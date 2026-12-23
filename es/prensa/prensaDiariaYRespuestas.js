// FASES 3-5 — prensa.js (5/5). Conversión desde el monolítico
// con cortes en fronteras de declaración VALIDADAS POR PARSER. Paridad:
// tools/test_paridad_logica.js. El juego real carga los monolíticos.
// v15: cabecera de documentación
// Parte 5/5 de prensa: respuesta de rueda con efectos, promesas de minutos, prensa IA de liga y evolución anual de periodistas.
// Procede del monolítico prensa.js (misma lógica, paridad verificada por tests).
// Contenido clave:
//   - responderRueda: aplica la respuesta elegida: efectos, memoria, moral y noticia con tono.
//   - titularDe: titular de noticia según el efecto de la respuesta.
//   - prometerMinutos: registra promesa de minutos (moral +0.8, memoria de 2 periodistas).
//   - prensaLigaDia: noticias IA diarias del estado de la liga (líder/colista).
//   - evolucionPeriodistas: verano: deriva de influencia, rencor -6 y cambios de medio.
//   - animoAficion: ánimo de la afición según expectativa (eufórica→indignada).
import { PERIODISTAS, medioDe, periEfecto, periRegistrar, prensaInit } from "./periodistasYRelacionPrensa.js";
import { noticia } from "./noticiasYFichajes.js";
import { JG, clamp, clasificacion, clubUsuario, pick, rnd } from "../core/index.js";
;

function responderRueda(pregunta, idxRespuesta) {
  const d = prensaInit();
  const c = JG.clubes[JG.clubUsuario];
  const resp = pregunta.respuestas[idxRespuesta];
  if (!resp) return { ok: false };
  const p = pregunta.periodista;
  const per = JG.prensa.periodistas[p.id];

  // 1) atributos del periodista según su personalidad
  periEfecto(p.id, resp.efecto);
  // 2) memoria
  periRegistrar(p.id, resp.efecto === "evasivo" ? "evasivo" : (resp.declara || resp.efecto),
    resp.efecto + (pregunta.jugador ? " (por " + JG.jugadores[pregunta.jugador].nombre + ")" : ""), pregunta.jugador);
  // 3) vestuario y afición
  d.expectativa = clamp(d.expectativa + (resp.dExp || 0), 0, 100);
  if (resp.dMoral) {
    for (const id of c.plantilla.slice(0, 30)) {
      const j = JG.jugadores[id];
      if (j) j.moral = clamp((j.moral || 5) + resp.dMoral, 0, 10);
    }
  }
  if (resp.dJug && pregunta.jugador) {
    const j = JG.jugadores[pregunta.jugador];
    if (j) j.moral = clamp((j.moral || 5) + resp.dJug, 0, 10);
  }
  // 4) noticia: el TONO depende de la relación (buena relación no garantiza
  //    positivo, pero el rencor tuerce incluso las buenas)
  let tonoNoticia = resp.dExp > 0 ? "positivo" : resp.dExp < 0 ? "negativo" : "neutral";
  if (per.ren >= 55 && p.agresividad >= 70) tonoNoticia = "negativo";
  else if (per.sim >= 65 && p.profesionalidad >= 75 && resp.dExp >= 0 && resp.efecto !== "evasivo") tonoNoticia = "positivo";
  JG.noticias.unshift(noticia("rueda", titularDe(resp.efecto, c.nombre, pregunta),
    "En la rueda de prensa posterior al partido, " + p.nombre + " (" + medioDe(p) + ") planteó la pregunta y el técnico respondió: " + resp.txt,
    { tono: tonoNoticia, periodista: p.id }));
  JG.noticias = JG.noticias.slice(0, 120);
  return { ok: true, efecto: resp.efecto, periodista: p.id };
}

function titularDe(efecto, club, pregunta) {
  const jn = pregunta && pregunta.jugador ? JG.jugadores[pregunta.jugador].nombre : null;
  const pn = pregunta && pregunta.periodista ? pregunta.periodista.nombre : "la prensa";
  const map = {
    "humilde": "El técnico del " + club + " se muestra humilde: «mérito de los jugadores»",
    "confiado": "«Aún no hemos visto el techo de este equipo», proclama el entrenador",
    "frió": "El entrenador resta importancia a la racha: «solo cuenta la siguiente victoria»",
    "sereno": "El proyecto no tiembla: «los resultados llegarán»",
    "desafiante": "Tenso cara a cara del entrenador con la prensa: «yo sigo convencido»",
    "auto-crítica": "El entrenador asume su parte de culpa ante la mala racha",
    "apoyo": "Apoyo público del entrenador a " + (jn || "su jugador"),
    "presión": "«Nadie tiene nada regalado»: el entrenador mandó un aviso al vestuario",
    "evasivo": "El entrenador esquiva las preguntas sobre sus jugadores",
    "promesa mercado": "El entrenador promete refuerzos antes del cierre del mercado",
    "prudencia": "«Estamos contentos con lo que hay»: el mercado, en standby",
    "distante": "El entrenador pasa del mercado: «me centro en el campo»",
    "cortante": "El entrenador corta en seco a la prensa rival",
    "contraataque": "Cruce verbal del entrenador con " + pn,
    "concesión": "El entrenador sorprende dando la razón a sus críticos",
  };
  return map[efecto] || "El entrenador comparece ante los medios";
}

// ---------- PROMESA DE MINUTOS ----------

function prometerMinutos(jugadorId, minutosPorPartido) {
  const d = prensaInit();
  const j = JG.jugadores[jugadorId];
  if (!j) return false;
  d.promesas = d.promesas.filter(p => p.jugadorId !== jugadorId);
  d.promesas.push({
    jugadorId, minutosPrometidos: minutosPorPartido,
    dia: JG.dia, minutosAntes: j.minutos, cumplida: null,
  });
  j.moral = clamp((j.moral || 5) + 0.8, 0, 10);
  periRegistrar(2, "promesa", "Prometiste " + minutosPorPartido + " minutos por partido a " + j.nombre, jugadorId);
  periRegistrar(4, "promesa", "Prometiste " + minutosPorPartido + " minutos por partido a " + j.nombre, jugadorId);
  return true;
}

// ---------- IA: estado de la liga ----------

function prensaLigaDia() {
  if (Math.random() > 0.25) return;
  const comps = ["L1", "L2"];
  for (const comp of comps) {
    if (Math.random() > 0.5) continue;
    const tabla = clasificacion(comp);
    if (!tabla || tabla.length < 4) continue;
    const lider = tabla[0], farolillo = tabla[tabla.length - 1];
    if (Math.random() < 0.5 && lider) {
      const cL = JG.clubes[lider.id];
      if (cL.id !== JG.clubUsuario) {
        JG.noticias.unshift(noticia("liga", "El " + cL.nombre + " manda en " + (comp === "L1" ? "Primera" : "Segunda"),
          cL.nombre + " lidera con " + lider.pts + " puntos tras " + lider.pj + " jornadas. La prensa lo señala como el equipo más sólido de la categoría.",
          { tono: "neutral" }));
      }
    } else if (farolillo && JG.clubes[farolillo.id].id !== JG.clubUsuario) {
      const cF = JG.clubes[farolillo.id];
      JG.noticias.unshift(noticia("liga", "El " + cF.nombre + " vive su particular calvario",
        "Colista con " + farolillo.pts + " puntos de " + farolillo.pj + " posibles. La prensa habla de un club en estado comatoso que necesita un milagro para salvar la categoría.",
        { tono: "neutral" }));
    }
    JG.noticias = JG.noticias.slice(0, 120);
    break;
  }
}

// ---------- v2.7: EVOLUCIÓN ENTRE TEMPORADAS ----------
// Al cerrar cada temporada: la influencia deriva, el rencor se enfría,
// los sensacionalistas pierden credibilidad si anunciaron una crisis que
// no llegó, y algunos cambian de medio (±influencia).

function evolucionPeriodistas() {
  prensaInit();
  const d = JG.prensa.deporte;
  const noticias = [];
  for (const p of PERIODISTAS) {
    const per = JG.prensa.periodistas[p.id];
    per.inf = clamp(per.inf + Math.round(rnd(-4, 5)), 10, 100);
    per.ren = clamp(per.ren - 6, 0, 100);
    if (d.rachaD < 3 && p.profesionalidad < 50 && Math.random() < 0.4) {
      noticias.push(noticia("liga", "El " + medioDe(p) + " rebaja el tono de su cobertura",
        "Tras una temporada sin la crisis anunciada, el espacio de " + p.nombre + " anuncia «más fútbol y menos ruido» en la próxima campaña.",
        { tono: "neutral", periodista: p.id }));
    }
    if (Math.random() < 0.12) {
      const saltos = [
        { medio: "Televisión nacional", dInf: +15 },
        { medio: "Podcast deportivo", dInf: +6 },
        { medio: "Diario digital", dInf: -8 },
      ];
      const salto = pick(saltos);
      const viejo = medioDe(p);
      per.evolucion = { temporada: JG.temporada, de: viejo, a: salto.medio, tipo: "traspaso" };
      per._medio = salto.medio;
      per.inf = clamp(per.inf + salto.dInf, 10, 100);
      noticias.push(noticia("liga", p.nombre + " ficha por " + salto.medio,
        "El periodista " + p.nombre + " deja " + viejo + " y se incorpora a " + salto.medio + ". Su seguimiento del " + JG.clubes[JG.clubUsuario].nombre + " continúa.",
        { tono: "neutral", periodista: p.id }));
    }
  }
  for (const n of noticias) JG.noticias.unshift(n);
  JG.noticias = JG.noticias.slice(0, 120);
}

// ---------- estado de ánimo de la afición ----------

function animoAficion() {
  const d = prensaInit();
  if (d.expectativa >= 80) return { txt: "eufórica", color: "ok" };
  if (d.expectativa >= 60) return { txt: "ilusionada", color: "ok" };
  if (d.expectativa >= 40) return { txt: "expectante", color: "" };
  if (d.expectativa >= 20) return { txt: "decepcionada", color: "bad" };
  return { txt: "indignada", color: "bad" };
}

export { animoAficion, evolucionPeriodistas, prensaLigaDia, prometerMinutos, responderRueda, titularDe };
