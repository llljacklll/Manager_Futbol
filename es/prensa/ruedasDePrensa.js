// FASES 3-5 — prensa.js (4/5). Conversión desde el monolítico
// con cortes en fronteras de declaración VALIDADAS POR PARSER. Paridad:
// tools/test_paridad_logica.js. El juego real carga los monolíticos.
// v15: cabecera de documentación
// Parte 4/5 de prensa: generación de la rueda de prensa con preguntas según contexto (racha, crisis, jugador, mercado, provocación).
// Procede del monolítico prensa.js (misma lógica, paridad verificada por tests).
// Contenido clave:
//   - generarRuedaPrensa: genera hasta 4 preguntas contextuales con 3 respuestas cada una.
import { PERIODISTAS, medioDe, prensaInit, tensionConPrensa } from "./periodistasYRelacionPrensa.js";
import { JG, clubUsuario, enVentanaFichajes } from "../core/index.js";
;

function generarRuedaPrensa() {
  const d = prensaInit();
  if (!d.ruedaPendiente || d.ruedaHecha) return null;
  const c = JG.clubes[JG.clubUsuario];
  const preguntas = [];
  const pool = PERIODISTAS.slice().sort(() => Math.random() - 0.5);
  const seguida = (pid) => JG.prensa.periodistas[pid];
  const quitar = (p) => { const i = pool.indexOf(p); if (i >= 0) pool.splice(i, 1); };

  // --- racha de victorias: el periodista disponible con mejor relación ---
  if (d.rachaV >= 3) {
    const p = pool.shift();
    preguntas.push({
      periodista: p,
      pregunta: p.nombre + " (" + medioDe(p) + "): «" + d.rachaV + " victorias seguidas. ¿Es este el mejor " + c.nombre + " de la última década?»",
      tema: "rachaV",
      respuestas: [
        { txt: "«El mérito es de los jugadores. Seguimos con los pies en el suelo, queda mucho.»", efecto: "humilde", dMoral: +0.3, dExp: +2 },
        { txt: "«Sí, y aún no hemos visto el techo de este equipo.»", efecto: "confiado", dMoral: +0.6, dExp: +6 },
        { txt: "«Las rachas no me interesan, solo la siguiente victoria.»", efecto: "frió", dMoral: 0, dExp: 0 },
      ],
    });
  }
  // --- crisis: si hay rencor, pregunta el que guarda rencor ---
  if (d.rachaD >= 2) {
    const conRencor = pool.filter(x => seguida(x.id).ren >= 45);
    const p = conRencor.length ? conRencor[0] : (pool.find(x => x.agresividad >= 70) || pool.shift());
    quitar(p);
    let preambulo = "";
    if (seguida(p.id).ren >= 45 && seguida(p.id).memoria.some(m => m.tipo === "evasivo")) {
      preambulo = "Otra vez esquivando, ¿no? ";
    }
    preguntas.push({
      periodista: p,
      pregunta: p.nombre + " (" + medioDe(p) + "): «" + preambulo + d.rachaD + " derrotas en los últimos partidos. ¿Temes por tu puesto?»",
      tema: "crisis",
      respuestas: [
        { txt: "«El proyecto es sólido. Los resultados llegarán: lo estamos trabajando cada día.»", efecto: "sereno", dMoral: +0.4, dExp: +1 },
        { txt: "«Que hable el club. Yo sigo igual de convencido del trabajo.»", efecto: "desafiante", dMoral: -0.2, dExp: -3 },
        { txt: "«Es cierto que el equipo está en un mal momento. Asumo mi responsabilidad.»", efecto: "auto-crítica", dMoral: +0.2, dExp: +4 },
      ],
    });
  }
  // --- jugador concreto: sequía / canterano / estrella ---
  const cands = c.plantilla.map(id => JG.jugadores[id]).filter(j => j && j.cedidoA == null);
  const seco = cands.find(j => (j.pos === "DC" || j.pos === "EI" || j.pos === "ED") && j.pj >= 4 && j.goles === 0 && j.minutos > 250);
  const estrellaEquipo = cands.slice().sort((a, b) => b.mediaBase - a.mediaBase)[0];
  const canterano = cands.find(j => j.canterano && j.pj >= 1 && j.edad <= 21);
  let jugadorPregunta = null, textoPreg = "", tipoJug = "";
  if (seco) { jugadorPregunta = seco; textoPreg = "no marca desde hace " + seco.pj + " partidos. ¿Le vas a seguir dando minutos?»"; tipoJug = "sequia"; }
  else if (canterano) { jugadorPregunta = canterano; textoPreg = "está cuajando grandes actuaciones. ¿Es el futuro del club?»"; tipoJug = "canterano"; }
  else if (estrellaEquipo) { jugadorPregunta = estrellaEquipo; textoPreg = "está en el punto de mira de los grandes. ¿Qué vais a hacer para retenerlo?»"; tipoJug = "estrella"; }
  if (jugadorPregunta && pool.length) {
    const p = pool.shift();
    const defensaPrev = PERIODISTAS.some(pp => JG.prensa.periodistas[pp.id].declaraciones.some(dd => dd.ref === jugadorPregunta.id && dd.tipo === "defensa" && !dd.usada));
    preguntas.push({
      periodista: p,
      pregunta: p.nombre + " (" + medioDe(p) + "): «" + (defensaPrev ? "Hace poco dijiste que confiabas plenamente en él, y " : "") + jugadorPregunta.nombre + " " + textoPreg,
      tema: "jugador",
      jugador: jugadorPregunta.id,
      tipoJug,
      respuestas: [
        { txt: "«Confío plenamente en él. Es pieza fundamental y tendrá minutos.»", efecto: "apoyo", dMoral: +0.8, dJug: +1.0, dExp: +2, declara: "defensa" },
        { txt: "«Cada uno tiene que ganarse el sitio. Aquí nadie tiene nada regalado.»", efecto: "presión", dMoral: 0, dJug: -0.4, dExp: 0, declara: "exigencia" },
        { txt: "«Prefiero no hablar de jugadores individuales.»", efecto: "evasivo", dMoral: 0, dJug: -0.1, dExp: -1 },
      ],
    });
  }
  // --- mercado ---
  if (enVentanaFichajes() && pool.length) {
    const p = pool.shift();
    const promesaMercado = PERIODISTAS.some(pp => JG.prensa.periodistas[pp.id].memoria.some(mm => mm.tipo === "promesa mercado" && JG.temporada === mm.temporada));
    preguntas.push({
      periodista: p,
      pregunta: p.nombre + " (" + medioDe(p) + "): «" + (promesaMercado ? "Prometiste refuerzos y aún no han llegado. " : "") + "El mercado está abierto. ¿Ficharéis a alguien antes de que cierre?»",
      tema: "mercado",
      respuestas: [
        { txt: "«Trabajamos en ello: traeremos refuerzos que ilusionen.»", efecto: "promesa mercado", dExp: +6 },
        { txt: "«Estamos contentos con la plantilla que tenemos.»", efecto: "prudencia", dExp: -2 },
        { txt: "«El mercado es un circo; yo me centro en el campo.»", efecto: "distante", dExp: 0 },
      ],
    });
  }
  // --- provocación (rival o agresivo) si hay tensión ---
  const tPrensa = tensionConPrensa();
  if ((d.tension >= 40 || tPrensa >= 45) && pool.length) {
    const p = pool.find(x => x.medioRival) || pool.find(x => x.agresividad >= 85);
    if (p) {
      quitar(p);
      preguntas.push({
        periodista: p,
        pregunta: p.nombre + " (" + medioDe(p) + "): «" + (seguida(p.id).ren >= 50 ? "Desde que llegaste solo nos has dado malas contestaciones. " : "") + "¿No crees que este proyecto se está quedando pequeño para la categoría?»",
        tema: "provocación",
        respuestas: [
          { txt: "«Con todo el respeto: no tengo nada que contestar a esa pregunta.»", efecto: "cortante", dMoral: +0.2, dExp: +3 },
          { txt: "«El que se está quedando pequeño es tu medio para cubrirnos.»", efecto: "contraataque", dMoral: +0.5, dExp: +5 },
          { txt: "«Puede que tengas razón, hay que mejorar mucho.»", efecto: "concesión", dMoral: -0.3, dExp: -5 },
        ],
      });
    }
  }
  // --- si aún no hay preguntas: el profesional pregunta por el próximo partido ---
  if (!preguntas.length) {
    const p = pool.find(x => x.personalidad === "profesional") || pool[0];
    if (p) {
      preguntas.push({
        periodista: p,
        pregunta: p.nombre + " (" + medioDe(p) + "): «¿Qué versión del equipo esperamos en el próximo partido?»",
        tema: "táctica",
        respuestas: [
          { txt: "«Un equipo intenso, con presión alta y valentía con el balón.»", efecto: "sereno", dMoral: +0.2, dExp: +1 },
          { txt: "«Prefiero que lo veáis en el campo, no lo voy a contar aquí.»", efecto: "distante", dMoral: 0, dExp: 0 },
        ],
      });
    }
  }
  return { preguntas: preguntas.slice(0, 4) };
}

// ---------- responder (v2.7: efectos por personalidad + memoria) ----------

export { generarRuedaPrensa };
