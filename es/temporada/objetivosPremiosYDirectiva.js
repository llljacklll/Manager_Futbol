// FASES 3-5 — engine2.js (12/19). Conversión desde el monolítico
// con cortes en fronteras de declaración VALIDADAS POR PARSER. Paridad:
// tools/test_paridad_logica.js. El juego real carga los monolíticos.
// v15: cabecera de documentación
// Módulo 12/19 de temporada: premios individuales (pichichi, mejor joven), objetivos de directiva y evaluación de cumplimiento.
// Procede del monolítico engine2.js (misma lógica, paridad verificada por tests).
// Contenido clave:
//   - premiosIndividuales: pichichi, mejor joven y top goleadores por competición.
//   - fijarObjetivos: objetivo de directiva según fuerza relativa del club.
//   - evaluarDirectivas: evalúa cumplimiento del objetivo (confianza usuario / reputación IA).
import { JG, clamp, clasificacion } from "../core/index.js";
;
import { COMPETICIONES } from "../datos/index.js";

function premiosIndividuales() {
  const premios = { pichichi: null, mejorJoven: null, porComp: {} };
  const jugadores = Object.values(JG.jugadores).filter(j => j.pj >= 10);
  const goleadores = jugadores.slice().sort((a, b) => b.goles - a.goles);
  if (goleadores.length) premios.pichichi = { id: goleadores[0].id, nombre: goleadores[0].nombre, goles: goleadores[0].goles };
  const jovenes = jugadores.filter(j => j.edad <= 21).sort((a, b) => b.notaMedia - a.notaMedia);
  if (jovenes.length) premios.mejorJoven = { id: jovenes[0].id, nombre: jovenes[0].nombre, nota: +jovenes[0].notaMedia.toFixed(1) };
  for (const comp of COMPETICIONES) {
    const idsClub = new Set(Object.values(JG.clubes).filter(cl => cl.comp === comp.id).map(cl => cl.id));
    const g = jugadores.filter(j => j.clubId != null && idsClub.has(j.clubId))
      .sort((a, b) => b.goles - a.goles).slice(0, 3)
      .map(j => ({ id: j.id, nombre: j.nombre, goles: j.goles, club: j.clubId }));
    if (g.length) premios.porComp[comp.id] = g;
  }
  return premios;
}

function fijarObjetivos() {
  for (const c of Object.values(JG.clubes)) {
    const tam = clasificacion(c.comp).length || 20;
    const fuerzaRel = c.fuerza - (c.nivel === 1 ? 80 : c.nivel === 2 ? 66 : 59);
    let objetivo;
    if (fuerzaRel > 5) objetivo = { tipo: "titulo", texto: "luchar por el título", umbral: 3 };
    else if (fuerzaRel > 0) objetivo = { tipo: "arriba", texto: "clasificarse en la parte alta", umbral: Math.ceil(tam * 0.25) };
    else if (fuerzaRel > -5) objetivo = { tipo: "mitad", texto: "quedar en la mitad de la tabla", umbral: Math.ceil(tam * 0.55) };
    else objetivo = { tipo: "salvacion", texto: "mantener la categoría", umbral: tam - 3 };
    c.directiva.objetivo = objetivo;
  }
}

function evaluarDirectivas(resumen) {
  for (const c of Object.values(JG.clubes)) {
    const orden = clasificacion(c.comp);
    const pos = orden.findIndex(e => e.id === c.id) + 1;
    const obj = c.directiva.objetivo;
    if (!pos || !obj) continue;
    const cumplido = pos <= obj.umbral;
    if (c.esUsuario) {
      const delta = cumplido ? 10 + (obj.umbral - pos) : -(6 + (pos - obj.umbral) * 0.8);
      c.directiva.confianza = clamp(c.directiva.confianza + delta, 0, 100);
      if (c.directiva.confianza <= 20) {
        JG.noticias.push({ dia: JG.dia, temporada: JG.temporada, titulo: "⚠️ La directiva está muy molesta",
          texto: "El presidente " + c.directiva.presidente + " amenaza con destituirte si no mejoran los resultados." });
      }
    } else {
      c.reputacion = clamp(c.reputacion + (cumplido ? 3 : -4) + (pos === 1 ? 8 : 0), 5, 95);
    }
    resumen.variaciones.push({ id: c.id, nombre: c.nombre, pos, objetivo: obj.texto, cumplido, confianza: c.directiva.confianza });
  }
}

function gruposDeNivel(nivel) {
  if (nivel === 3) return ["R1G1","R1G2"];
  if (nivel === 4) return ["R2G1","R2G2","R2G3","R2G4","R2G5"];
  return null;
}

export { evaluarDirectivas, fijarObjetivos, gruposDeNivel, premiosIndividuales };
