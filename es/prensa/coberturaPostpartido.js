// FASES 3-5 — prensa.js (2/5). Conversión desde el monolítico
// con cortes en fronteras de declaración VALIDADAS POR PARSER. Paridad:
// tools/test_paridad_logica.js. El juego real carga los monolíticos.
// v15: cabecera de documentación
// Parte 2/5 de prensa: cobertura tras cada partido del usuario (rachas, expectativa, noticias contextuales, verificación de promesas).
// Procede del monolítico prensa.js (misma lógica, paridad verificada por tests).
// Contenido clave:
//   - prensaTrasPartido: gancho tras el partido: rachas, expectativa, verificación de declaraciones, noticias.
//   - verificarDeclaraciones: contrasta declaraciones pasadas con los hechos (rescates, defensas, exigencias).
import { periRegistrar, prensaInit } from "./periodistasYRelacionPrensa.js";
import { noticia, verificarDeclaraciones } from "./noticiasYFichajes.js";
import { JG, clamp, clubUsuario } from "../core/index.js";

function prensaTrasPartido(r) {
  const d = prensaInit();
  const c = JG.clubes[JG.clubUsuario];
  const esCasa = r.casa === c.id;
  const gMio = esCasa ? r.gC : r.gF, gRiv = esCasa ? r.gF : r.gC;
  if (gMio > gRiv) { d.rachaV++; d.rachaE = 0; d.rachaD = 0; }
  else if (gMio === gRiv) { d.rachaE++; }
  else { d.rachaD++; d.rachaE = 0; d.rachaV = 0; }
  const deltaExp = gMio > gRiv ? 6 : gMio === gRiv ? 0 : -7;
  d.expectativa = clamp(d.expectativa + deltaExp, 0, 100);
  d.tension = clamp(d.tension + (gMio < gRiv ? 12 : gMio === gRiv ? 3 : -8), 0, 100);

  // ===== verificación de DECLARACIONES COMPROMETIDAS contra la realidad =====
  verificarDeclaraciones(gMio, gRiv, r);

  // ===== noticias CONTEXTUALES =====
  const nuevas = [];
  if (d.rachaV >= 3) {
    nuevas.push(noticia("elogio", "¡" + d.rachaV + " victorias seguidas!",
      "El " + c.nombre + " encadena " + d.rachaV + " triunfos consecutivos. La prensa empieza a comparar al equipo con los mejores de la categoría y el nombre del entrenador suena para premios individuales.",
      { tono: "positivo" }));
  }
  if (d.rachaD >= 3) {
    nuevas.push(noticia("critica", "Tercera derrota seguida: empiezan las críticas",
      "El " + c.nombre + " suma " + d.rachaD + " derrotas consecutivas y la prensa cuestiona el proyecto. Los analistas piden cambios urgentes en el once y en el sistema de juego.",
      { tono: "negativo" }));
    if (d.rachaD >= 5) {
      nuevas.push(noticia("critica", "Crisis total: se habla de cambio de banquillo",
        "Con " + d.rachaD + " derrotas seguidas, la prensa deportiva sitúa al entrenador del " + c.nombre + " contra las cuerdas. Los medios barajan nombres de recambio.",
        { tono: "negativo" }));
    }
  }
  if (gMio - gRiv >= 4) {
    nuevas.push(noticia("elogio", "Goleada histórica del " + c.nombre,
      "El " + gMio + "-" + gRiv + " ante el " + (esCasa ? JG.clubes[r.fuera].nombre : JG.clubes[r.casa].nombre) + " devuelve la ilusión a la grada. La prensa habla de la mejor versión del equipo en años.",
      { tono: "positivo" }));
  } else if (gRiv - gMio >= 4) {
    nuevas.push(noticia("critica", "Humillación: " + gMio + "-" + gRiv,
      "Una derrota por " + (gRiv - gMio) + " goles que duele. La prensa califica el partido de «vergüenza» y exige explicaciones inmediatas.",
      { tono: "negativo" }));
  }
  const canteranoDebut = (r.eventos || []).find(e => e.tipo === "gol" && e.jug && JG.jugadores[e.jug] && JG.jugadores[e.jug].canterano && JG.jugadores[e.jug].pj <= 3);
  if (canteranoDebut) {
    const jc = JG.jugadores[canteranoDebut.jug];
    nuevas.push(noticia("cantera", "El futuro tiene nombre: " + jc.nombre,
      "El canterano " + jc.nombre + " (" + jc.edad + " años) ha marcado en apenas " + jc.pj + " partidos con el primer equipo. La prensa local ya lo compara con los mitos de la cantera y pide que continúe en el club.",
      { tono: "positivo", jugador: jc.id }));
  }
  for (const id of c.plantilla.slice(0, 30)) {
    const j = JG.jugadores[id];
    if (!j || j.cedidoA != null) continue;
    if ((j.pos === "DC" || j.pos === "EI" || j.pos === "ED") && j.pj >= 4 && j.goles === 0 && j.minutos > 250) {
      if (!JG.prensa.sequito[id] || JG.dia - JG.prensa.sequito[id].dia >= 21) {
        JG.prensa.sequito[id] = { dia: JG.dia, tipo: "sequia" };
        nuevas.push(noticia("sequia", j.nombre + " no marca desde el inicio de la temporada",
          "Lleva " + j.minutos + " minutos y " + j.pj + " partidos sin ver puerta. La prensa pregunta si es un mal momento de forma o si el sistema no le favorece. El entorno le ve bajo de moral.",
          { tono: "neutral", jugador: id }));
      }
      break;
    }
  }
  const promesasVivas = d.promesas.filter(p => {
    const j = JG.jugadores[p.jugadorId];
    return j && j.clubId === c.id && !p.cumplida;
  });
  for (const p of promesasVivas) {
    const j = JG.jugadores[p.jugadorId];
    const partidosDesde = JG.resultados.filter(x => x.dia > p.dia && (x.casa === c.id || x.fuera === c.id)).length;
    const minutosDesde = j.minutos - (p.minutosAntes || 0);
    if (partidosDesde >= 3 && minutosDesde < p.minutosPrometidos * partidosDesde * 0.5) {
      p.cumplida = "rota";
      nuevas.push(noticia("promesa", "Polémica: " + j.nombre + " prometió minutos que no llegan",
        "El vestuario sabe que el entrenador le prometió " + p.minutosPrometidos + " minutos por partido y apenas ha disputado " + minutosDesde + " en " + partidosDesde + " partidos. La prensa habla de tensión interna.",
        { tono: "negativo", jugador: j.id }));
      j.moral = clamp((j.moral || 5) - 1.2, 0, 10);
      periRegistrar(2, "promesa rota", "Le prometiste minutos a " + j.nombre + " y no cumpliste", j.id);
      periRegistrar(4, "promesa rota", "Le prometiste minutos a " + j.nombre + " y no cumpliste", j.id);
    }
  }
  for (const n of nuevas.slice(0, 4)) {
    JG.noticias.unshift(n);
    if (n.tono === "positivo") d.expectativa = clamp(d.expectativa + 2, 0, 100);
  }
  JG.noticias = JG.noticias.slice(0, 120);
  d.ruedaPendiente = true;
  d.ruedaHecha = false;
}

// las declaraciones pasadas se contrastan con los hechos

export { prensaTrasPartido };
