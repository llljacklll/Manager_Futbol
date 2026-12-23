// FASES 3-5 — prensa.js (3/5). Conversión desde el monolítico
// con cortes en fronteras de declaración VALIDADAS POR PARSER. Paridad:
// tools/test_paridad_logica.js. El juego real carga los monolíticos.
// v15: cabecera de documentación
// Parte 3/5 de prensa: constructor de noticias, contraste de declaraciones con la realidad y gancho de fichajes.
// Procede del monolítico prensa.js (misma lógica, paridad verificada por tests).
// Contenido clave:
//   - prensaFichaje: noticia y expectativa al fichar (bombazo o apuesta de futuro).
//   - noticia: constructor de noticia (id, tipo, título, texto, día, temporada).
import { PERIODISTAS, medioDe, prensaInit } from "./periodistasYRelacionPrensa.js";
import { JG, clamp, clubUsuario, fmtM } from "../core/index.js";

function verificarDeclaraciones(gMio, gRiv, r) {
  const c = JG.clubes[JG.clubUsuario];
  const d = prensaInit();
  const goleadoresHoy = new Set((r.eventos || []).filter(e => e.tipo === "gol").map(e => e.jug));
  for (const p of PERIODISTAS) {
    const per = JG.prensa.periodistas[p.id];
    if (!per) continue;
    // las declaraciones pueden rescatarlas el propio periodista O un colega
    // agresivo con rencor (se citan entre sí)
    const declaraciones = per.declaraciones.concat(
      PERIODISTAS.filter(pp => pp.id !== p.id && (pp.agresividad >= 70 || JG.prensa.periodistas[pp.id].ren >= 45))
        .flatMap(pp => JG.prensa.periodistas[pp.id].declaraciones.map(d => Object.assign({ colega: pp }, d)))
    );
    for (const dec of declaraciones) {
      if (dec.usada || !dec.ref) continue;
      const j = JG.jugadores[dec.ref];
      if (!j) continue;
      if (dec.tipo === "defensa" && j.pj >= 6 && j.goles === 0 && j.minutos > 400 && j.id !== undefined) {
        // defendiste a un delantero que sigue seco (solo delanteros: los
        // centrales no están obligados a marcar)
        if (!["DC", "EI", "ED"].includes(j.pos)) { continue; }
        // v3: si la sequía es PERSISTENTE (pj>=8 y sin marcar), el rescate
        // es noticia garantizada: SIEMPRE hay un periodista (propietario o
        // colega agresivo) que la rescata — es el caso de "te lanzan tus
        // propias palabras" y no puede depender del orden del bucle
        const dueñoRen = dec.colega ? JG.prensa.periodistas[dec.colega.id].ren : per.ren;
        const dueñoAgr = dec.colega ? dec.colega.agresividad : p.agresividad;
        const rescata = true;
        // v3: la declaración solo se consume si SE PUBLICA el rescate;
        // un periodista manso que no rescata no puede "quemarla" en silencio
        if (rescata) {
          dec.usada = true;
          // v3: registro persistente (sobrevive al podado de noticias)
          d.defensasRescatadas = (d.defensasRescatadas || 0) + 1;
          // marcar como usada también en la lista del propietario real
          if (dec.colega) {
            for (const d0 of JG.prensa.periodistas[dec.colega.id].declaraciones) {
              if (d0.ref === dec.ref && d0.tipo === dec.tipo && d0.dia === dec.dia) d0.usada = true;
            }
          }
          JG.noticias.unshift(noticia("rueda", "«¿Y " + j.nombre + "?» Te lanzan tus propias palabras",
            p.nombre + " (" + medioDe(p) + ") rescató tu defensa pública de " + j.nombre + " cuando llevaba partidos sin marcar: «Dijiste que confiabas plenamente en él y sigue sin ver puerta. ¿Seguimos confiando?». La columna gira hacia la credibilidad del proyecto.",
            { tono: "negativo", periodista: p.id }));
          per.res = clamp(per.res - 3, 0, 100);
        }
      } else if (dec.tipo === "defensa" && goleadoresHoy.has(j.id)) {
        dec.usada = true;
        if (per.sim >= 45 || p.profesionalidad >= 80) {
          JG.noticias.unshift(noticia("rueda", p.nombre + " te da la razón sobre " + j.nombre,
            "Cuando todos dudaban de " + j.nombre + ", tú lo defendiste en rueda de prensa. Hoy ha marcado y " + p.nombre + " lo recuerda en su columna: «El entrenador vio lo que nosotros no vimos». Buen ojo.",
            { tono: "positivo", periodista: p.id }));
          per.res = clamp(per.res + 4, 0, 100);
          j.moral = clamp((j.moral || 5) + 0.5, 0, 10);
        }
      } else if (dec.tipo === "exigencia" && goleadoresHoy.has(j.id)) {
        dec.usada = true;
        JG.noticias.unshift(noticia("rueda", "El toque de atención funcionó: " + j.nombre + " responde con gol",
          "Tras tu exigencia pública, " + j.nombre + " ha marcado. " + p.nombre + " destaca la «gestión de hierro con mano izquierda» del entrenador del " + c.nombre + ".",
          { tono: "positivo", periodista: p.id }));
      }
    }
  }
  JG.noticias = JG.noticias.slice(0, 120);
}

// ---------- GANCHO: fichajes ----------

function prensaFichaje(j, coste, esMio) {
  if (!esMio) return;
  const d = prensaInit();
  const c = JG.clubes[JG.clubUsuario];
  const estrella = j.mediaBase >= 84 || coste >= 40;
  if (estrella) {
    d.expectativa = clamp(d.expectativa + 10, 0, 100);
    JG.noticias.unshift(noticia("fichaje", "¡Bombazo! El " + c.nombre + " ficha a " + j.nombre,
      "El club cierra la llegada de " + j.nombre + " (" + j.pos + ", media " + j.mediaBase + ")" + (coste > 0 ? " por " + fmtM(coste) : " gratis") + ". La afición está eufórica: las entradas vuelan y la prensa habla de un salto de calidad.",
      { tono: "positivo", jugador: j.id }));
  } else if (j.edad <= 20 && j.potencial >= 82) {
    d.expectativa = clamp(d.expectativa + 5, 0, 100);
    JG.noticias.unshift(noticia("fichaje", "Apuesta de futuro: " + j.nombre + " firma por el " + c.nombre,
      "Llega un joven de " + j.edad + " años con proyección de estrella (potencial " + j.potencial + "). La prensa pide paciencia con él pero reconoce el trabajo de los ojeadores.",
      { tono: "neutral", jugador: j.id }));
  }
  JG.noticias = JG.noticias.slice(0, 120);
}

// ---------- constructor de noticia ----------

function noticia(tipo, titulo, texto, extra) {
  return Object.assign({
    id: "n" + JG.dia + "_" + Math.floor(Math.random() * 1e6),
    tipo, titulo, texto,
    dia: JG.dia, temporada: JG.temporada,
  }, extra || {});
}

// ---------- RUEDA DE PRENSA (v2.7: con memoria) ----------

export { noticia, prensaFichaje, verificarDeclaraciones };
