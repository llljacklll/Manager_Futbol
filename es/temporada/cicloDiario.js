// FASES 3-5 — engine2.js (4/19). Conversión desde el monolítico
// con cortes en fronteras de declaración VALIDADAS POR PARSER. Paridad:
// tools/test_paridad_logica.js. El juego real carga los monolíticos.
// v15: cabecera de documentación
// Módulo 4/19 de temporada: avance diario completo (jornadas, copa, prensa, finanzas, mercado IA) y rutina diaria por jugador.
// Procede del monolítico engine2.js (misma lógica, paridad verificada por tests).
// Contenido clave:
//   - avanzarDia: un día de juego: entrenadores, cesiones IA, confianza, ojeadores, jornadas, copa, prensa, rumores, finanzas, mercado IA, obras.
//   - proximoDiaPartido: próximo día con partido de liga o copa del club.
//   - jugarPartidoEquipo: aplica minutos, desgaste, tarjetas/sanciones, nota e indicadores a cada participante.
import { indicadoresTrasPartido } from "../cantera/index.js";
import { destitucionesIA, efectoEntrenador } from "../mundo/index.js";
import { iaOfertasCesiones } from "../fichajes/index.js";
import { prensaLigaDia, prensaTrasPartido } from "../prensa/index.js";
import { evolucionarRumores, generarRumoresDia } from "../rumores/index.js";
import { DIAS_TEMPORADA, JG, clamp, clubUsuario, mediaEfectiva, rellenarPlantilla, rnd, rndInt } from "../core/index.js";
import { notaJugadorMotor, simularPartido } from "./simulacionPartidos.js";
import { eventosDiariosJugadores, finanzasDiarias } from "./economiaDiariaYEventos.js";
import { avanzarObras } from "./instalacionesYMercado.js";
import { iaFichajes, iaOfertasAUsuario } from "./traspasos.js";
import { iaCesiones, resolverBusquedaOjeadores } from "./ofertasCesionesYOjeadores.js";
import { COPA_FASES, eventoCantera, jugarCopaSiToca, jugarSupercopaSiToca } from "./copasYEventosCantera.js";
import { evaluarConfianzaMensual } from "./confianzaDirectiva.js";
import { COMPETICIONES } from "../datos/index.js";

function jugarPartidoEquipo(club, alin, partido, gf, gc, eqMotor, sucesosMotor) {
  const ganado = gf > gc, empatado = gf === gc;
  const resPartido = ganado ? "ganado" : empatado ? "empatado" : "perdido";
  // v4: TODO sale del motor — participantes reales (titulares, suplentes que
  // entraron, sustituidos y expulsados), minutos exactos, tarjetas y lesiones
  // ocurridas DENTRO del partido (antes se sorteaban aparte y sin relación).
  const part = [];
  const vistos = new Set();
  if (eqMotor) {
    for (const pl of eqMotor.jug.concat(eqMotor.retirados || [])) {
      if (vistos.has(pl.id)) continue;
      vistos.add(pl.id);
      const ini = pl.minEntra || 0, fin = pl.minSale != null ? pl.minSale : 90;
      part.push({ pl, j: pl.j, min: Math.max(1, fin - ini) });
    }
  } else {
    for (const id of alin.once) { const j = JG.jugadores[id]; if (j) part.push({ pl: null, j, min: 90 }); }
  }
  const lineas = [];
  for (const { pl, j, min } of part) {
    j.pj++;
    j.minutos += min;
    j._ultimoPartidoDia = JG.dia;
    const presExtra = club.tactica && club.tactica.presion === "muy_alta" ? 0.11
      : (club.tactica && club.tactica.presion === "alta" ? 0.07 : 0);
    let coste;
    if (pl && typeof pl.en === "number") {
      // Usar el desgaste real del motor (pl.en) evitando el doble coste fijo anterior
      const desgasteMotor = Math.max(0, j.energia - pl.en);
      coste = desgasteMotor * 0.85 + min * presExtra * 0.25 * rnd(0.9, 1.1);
    } else {
      coste = min * (0.34 + presExtra) * rnd(0.9, 1.1);
    }
    j.energia = clamp(j.energia - coste, 5, 100);
    if (pl) {
      if (pl.amarillas) j.tarjetasA += pl.amarillas;
      if (pl.roja) {
        j.tarjetasR++;
        j.sancionPartidos = Math.max(j.sancionPartidos, pl.rojaDoble ? 1 : rndInt(1, 3));
      } else if (pl.amarillas && j.tarjetasA % 5 === 0) {
        j.sancionPartidos = Math.max(j.sancionPartidos, 1);   // ciclo de 5 amarillas
      }
    }
    let notaFinal;
    if (pl) notaFinal = notaJugadorMotor(pl, gf, gc, min);
    else {
      notaFinal = (ganado ? 6.6 : empatado ? 6.2 : 5.8) + rnd(-0.7, 0.8) + (mediaEfectiva(j) - 75) * 0.012;
    }
    const notaRed = Math.round(clamp(notaFinal, 3, 10) * 10) / 10;
    j.notas.push(notaRed);
    j.notaMedia = j.notas.reduce((a, b) => a + b, 0) / j.notas.length;
    indicadoresTrasPartido(j, notaFinal, gf, gc, min, resPartido);
    if (pl && pl.goles > 0) j._golEstePartido = pl.goles;
    lineas.push({
      id: j.id, rol: pl ? pl.rolIni : null, nota: notaRed, min,
      g: pl ? pl.goles : 0, a: pl ? pl.asist : 0,
      dis: pl ? pl.disparos : 0, dp: pl ? pl.disparosPuerta : 0,
      pases: pl ? pl.pasesTotal : 0, pasesOk: pl ? pl.pasesOk : 0, par: pl ? pl.paradas : 0,
      am: pl ? pl.amarillas : 0, roja: pl ? pl.roja : false, lesion: pl ? pl.lesionado : false,
      entra: pl && pl.minEntra ? pl.minEntra : 0, sale: pl && pl.minSale != null ? pl.minSale : null,
    });
  }
  partido.jugadores = partido.jugadores || {};
  partido.jugadores[club.id] = lineas;
}
// goleador y asistente exactos por gol

// ---------- avanzar UN DÍA ----------

function avanzarDia() {
  // v2.4: efecto de los entrenadores y destituciones IA
  for (const c of Object.values(JG.clubes)) efectoEntrenador(c);
  destitucionesIA();
  // v2.1: ofertas de cesión que LLEGAN al usuario
  iaOfertasCesiones();
  // v2.1 A11: confianza de la directiva DINÁMICA (revisión mensual)
  if (JG.dia % 30 === 0) evaluarConfianzaMensual();
  // v2.1 A14: informes de ojeadores cuando toca
  resolverBusquedaOjeadores();
  if (JG.dia > DIAS_TEMPORADA) return false;
  JG.dia++;
  // 1) jornadas cuyo día coincide
  // v3.2: en simulación masiva (tests/fin de temporada/calibración) TODO se
  // simula; en juego normal MI partido queda pendiente para el usuario
  const esSimulacionMasiva = globalThis._SIMULACION_MASIVA === true;
  for (const comp of COMPETICIONES) {
    const idx = JG.jornadas[comp.id] || 0;
    if (idx >= comp.jornadas) continue;
    const diaJor = JG.plan[comp.id] ? JG.plan[comp.id][idx] : null;
    if (diaJor === JG.dia) {
      const cal = JG.calendarios[comp.id];
      if (cal && cal[idx]) {
        for (const [idC, idF] of cal[idx]) {
          const c = JG.clubes[idC], f = JG.clubes[idF];
          // v3.2 (feedback usuario): MI partido NO se simula aquí — queda
          // pendiente para que el usuario lo juegue con «⚽ Jugar partido»;
          // el resto de la jornada sí avanza
          if (c && f && !((idC === JG.clubUsuario || idF === JG.clubUsuario) && !esSimulacionMasiva)) {
            simularPartido(c, f, comp.id, "J" + (idx + 1), false);
          }
        }
      }
      JG.jornadas[comp.id] = idx + 1;
    }
  }
  // 2) copa y supercopa si toca hoy
  jugarCopaSiToca();
  // v2.3: prensa — mi partido del día alimenta la memoria de prensa
  const cU = JG.clubes[JG.clubUsuario];
  if (cU) {
    const miResHoy = JG.resultados.find(r => r.dia === JG.dia && (r.casa === cU.id || r.fuera === cU.id));
    if (miResHoy && !miResHoy._prensa) { miResHoy._prensa = true; prensaTrasPartido(miResHoy); }
  }
  prensaLigaDia();
  // v2.8: rumores y filtraciones (generación + evolución diaria)
  generarRumoresDia();
  evolucionarRumores();
  jugarSupercopaSiToca();
  // 3) evolución diaria de jugadores
  eventosDiariosJugadores();
  // 3b) urgencia del usuario: nunca por debajo de 14 disponibles
  const cu = JG.clubUsuario != null ? JG.clubes[JG.clubUsuario] : null;
  if (cu && cu.plantilla.length < 14) {
    const antes = cu.plantilla.length;
    rellenarPlantilla(cu, 15);
    if (cu.plantilla.length > antes) {
      JG.noticias.push({ dia: JG.dia, temporada: JG.temporada, titulo: "Fichajes de urgencia",
        texto: "Con la plantilla mermada (" + antes + " jugadores), el club ha incorporado " + (cu.plantilla.length - antes) + " refuerzos de emergencia." });
    }
  }
  // 4) finanzas diarias (1/365 del anual)
  for (const c of Object.values(JG.clubes)) finanzasDiarias(c);
  // 5) mercado IA y ofertas (con ventana)
  iaFichajes();
  if (JG.dia % 14 === 0) iaOfertasAUsuario();
  if (JG.dia % 45 === 0) eventoCantera();
  if (JG.dia % 60 === 0) iaCesiones();
  // 6) obras: avanzar construcciones
  avanzarObras();
  // 7) sanciones: contar al final del día de partido (el jugador sancionado
  //    pierde los partidos según se jueguen; simplificado: -1 partido/día con partido)
  return true;
}

// avanzar hasta el próximo día con partido del usuario (o fin de jornada)

function proximoDiaPartido(club) {
  // próxima fecha de liga, copa o supercopa del club
  const comp = club.comp;
  const idx = JG.jornadas[comp] || 0;
  if (idx < COMPETICIONES.find(c => c.id === comp).jornadas && JG.plan[comp]) {
    const d = JG.plan[comp][idx];
    if (d > JG.dia) return d;
  }
  // copa pendiente
  if (JG.copa && JG.copa.cruces) {
    const fase = COPA_FASES[JG.copa.fase];
    if (fase && JG.copa.cruces.some(cr => cr && (cr[0] === club.id || (cr[1] && cr[1] === club.id)))) {
      if (fase.dia > JG.dia) return fase.dia;
    }
  }
  return null;
}

// ---------- evolución diaria ----------

export { avanzarDia, jugarPartidoEquipo, proximoDiaPartido };
