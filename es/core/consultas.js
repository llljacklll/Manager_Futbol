// FASE 1 — core/consultas.js (reorganización por responsabilidad).
// Cuerpos copiados VERBATIM de su fichero de origen (ver docs/auditoria/FUNCIONES_F1.json).
// El juego real sigue cargando los monolíticos; paridad verificada por tests.

// v15: cabecera de documentación
// Consultas de uso general sobre el estado global: clasificación, club del usuario, ventanas de fichajes y valor real.
// Procede del monolítico engine2.js (misma lógica, paridad verificada por tests).
// Contenido clave:
//   - clasificacion: tabla ordenada por puntos, diferencia de goles y goles.
//   - clubUsuario: club controlado por el usuario.
//   - enVentanaFichajes: true en ventanas de agosto (días ≤30) y enero (180-225).
//   - minDesdeUltimoPartido: días desde el último partido del jugador.
//   - valorReal: valor ajustado por contrato corto y edad.
import { DIAS_ANIO } from "./constantes.js";
import { JG } from "./estadoGlobal.js";

function clasificacion(compId) {
  const t = JG.tablas[compId];
  if (!t) return [];
  return Object.values(t).sort((a, b) =>
    b.pts - a.pts || (b.gf - b.gc) - (a.gf - a.gc) || b.gf - a.gf || a.nombre.localeCompare(b.nombre));
}

function clubUsuario() { return JG.clubes[JG.clubUsuario]; }

function enVentanaFichajes() {
  const dia = JG.dia;
  return dia <= 30 || (dia >= 180 && dia <= 225);   // ago y enero
}

// v1.4: agentes libres REALES de inicio de temporada 2026/27 (50 jugadores
// verificados sin equipo en ago-sep 2026). Sin jugadores inventados.

function minDesdeUltimoPartido(j) {
  if (j._ultimoPartidoDia == null) return 99;
  return JG.dia - j._ultimoPartidoDia;
}

// v2.1 A11: la confianza del presidente cambia CADA MES según la
// posición real en la tabla frente al objetivo, no solo al fin de
// temporada. Líder con ventaja = confianza alta; hundido = cae.

function valorReal(j) {
  let v = j.valor;
  if (j.contrato <= DIAS_ANIO * 0.5) v *= 0.55;
  else if (j.contrato <= DIAS_ANIO * 1.5) v *= 0.8;
  if (j.edad >= 32) v *= 0.6;
  else if (j.edad <= 21) v *= 1.15;
  return +v.toFixed(2);
}

export { clasificacion, clubUsuario, enVentanaFichajes, minDesdeUltimoPartido, valorReal };
