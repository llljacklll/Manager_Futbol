// FASES 3-5 — engine2.js (14/19). Conversión desde el monolítico
// con cortes en fronteras de declaración VALIDADAS POR PARSER. Paridad:
// tools/test_paridad_logica.js. El juego real carga los monolíticos.
// v15: cabecera de documentación
// Módulo 14/19 de temporada: arranque de temporada (calendarios, tablas, TV, objetivos, copa) y creación del mundo completo.
// Procede del monolítico engine2.js (misma lógica, paridad verificada por tests).
// Contenido clave:
//   - caducarOfertasRecibidas: expira ofertas pendientes y cesiones viejas al iniciar temporada.
//   - iniciarTemporada: resetea día/resultados, genera calendarios, tablas, ingresos TV, objetivos y copa.
//   - nuevaPartida: crea el mundo completo: clubes, filiales, plantillas reales, libres, entrenadores y temporada 1.
//   - sustituirPorInventado: reemplaza un club por el inventado del usuario (colores, estadio, plantilla procedural).
import { asignarEntrenadoresMundo, elegirCapitanes } from "../mundo/index.js";
import { CONT, JG, cargarPlantillasReales, clubUsuario, generarCantera, generarPlantilla, nombreTemporada, nuevoClub, rellenarPlantilla } from "../core/index.js";
import { generarCalendario, planificarTemporada } from "./calendario.js";
import { calcularPresupuestoSalarial, ingresosTV, registrarMovimiento } from "./economiaDiariaYEventos.js";
import { generarLibresIniciales } from "./instalacionesYMercado.js";
import { iniciarCopa } from "./copasYEventosCantera.js";
import { fijarObjetivos } from "./objetivosPremiosYDirectiva.js";
import { COMPETICIONES, EQUIPOS_POR_COMP } from "../datos/index.js";

function caducarOfertasRecibidas() {
  if (!Array.isArray(JG.ofertasRecibidas)) return;
  const clubId = JG.clubUsuario;
  for (const of of JG.ofertasRecibidas) {
    if (of.estado === "pendiente") {
      const j = JG.jugadores && JG.jugadores[of.jugador];
      if ((of.expira != null && JG.dia > of.expira) || !j || j.clubId !== clubId) {
        of.estado = "caducada";
      }
    }
    if (of.tipo === "cesion" && !of.resuelta) {
      const j = JG.jugadores && JG.jugadores[of.jugador];
      if (!j || j.clubId !== clubId || j.cedidoA != null || (of.dia != null && JG.dia - of.dia > 30)) {
        of.resuelta = true;
      }
    }
  }
}

function iniciarTemporada() {
  JG.dia = 1;
  JG.resultados = [];
  JG.resultadosPlayoff = [];
  JG.tablas = {};
  JG.calendarios = {};
  JG.jornadas = {};
  JG.plan = planificarTemporada();     // días ALEATORIOS por jornada (feedback usuario)
  for (const comp of COMPETICIONES) {
    const ids = Object.values(JG.clubes).filter(c => c.comp === comp.id && !c.soloGestion).map(c => c.id);
    if (ids.length < 2) continue;
    const ida = generarCalendario(ids);
    const vuelta = ida.map(jor => jor.map(p => [p[1], p[0]]));
    // barajar el orden de las jornadas de ida y vuelta para más variedad
    for (const bloq of [ida, vuelta]) {
      for (let i = bloq.length - 1; i > 0; i--) {
        const k = Math.floor(Math.random() * (i + 1));
        [bloq[i], bloq[k]] = [bloq[k], bloq[i]];
      }
    }
    JG.calendarios[comp.id] = ida.concat(vuelta);
    JG.jornadas[comp.id] = 0;
    JG.tablas[comp.id] = {};
    for (const id of ids) {
      JG.tablas[comp.id][id] = { id, nombre: JG.clubes[id].nombre, pj: 0, pg: 0, pe: 0, pp: 0, gf: 0, gc: 0, pts: 0 };
    }
  }
  for (const c of Object.values(JG.clubes)) {
    const tv = ingresosTV(c);
    registrarMovimiento(c, "Ingresos de TV y patrocinios (inicio de temporada)", tv, "tv");
    c.presupuestoFichajes = +(Math.max(1, c.presupuestoFichajes * 0.4 + tv * 0.25)).toFixed(2);
    c.presupuestoSalarial = calcularPresupuestoSalarial(c);
    c.finanzas.porConcepto = {};
    c.obras = [];
  }
  fijarObjetivos();
  iniciarCopa();
  JG.supercopaPendiente = false;
  JG.transferencias = JG.transferencias || [];
  JG.ofertasRecibidas = JG.ofertasRecibidas || [];
  caducarOfertasRecibidas();
  JG._mediaEstrellas = null;   // recalcular estrellas
  JG.noticias.push({ dia: JG.dia, temporada: JG.temporada, titulo: "Empieza la temporada " + nombreTemporada(JG.temporada),
    texto: "Nuevos calendarios con jornadas en fechas aleatorias, mercado abierto hasta el día 30 y Copa del Rey en el horizonte." });
}

function nuevaPartida(config) {
  CONT._pid = 1; CONT._cid = 1; CONT._tid = 1;
  JG.jugadores = {};
  JG.clubes = {};
  JG.transferencias = [];
  JG.ofertasRecibidas = [];
  JG.noticias = [];
  JG.temporada = 1;
  JG.dificultad = config.dificultad || "normal";
  for (const comp of COMPETICIONES) {
    for (const def of EQUIPOS_POR_COMP[comp.id]) nuevoClub(def, comp.id);
  }
  for (const c of Object.values(JG.clubes)) {
    if (c.filialDe) {
      const padre = Object.values(JG.clubes).find(p => p.nombre === c.filialDe);
      if (!padre) continue;
      // con varios filiales reales (Castilla + Real Madrid C), el
      // filial PRINCIPAL es el de categoría más alta (nivel más bajo)
      const actual = padre.filialId ? JG.clubes[padre.filialId] : null;
      if (!actual || c.nivel < actual.nivel) padre.filialId = c.id;
    }
  }
  // v2.0: filial para TODOS los clubes de nivel 1-2 sin filial propio.
  // Los filiales reales (31) ya están enlazados. Los que faltan se
  // generan como filial "amistoso": existe para la gestión (subir,
  // bajar, ceder, cantera) pero NO compite en liga, para no alterar
  // los tamaños reales de las categorías.
  for (const c of Object.values(JG.clubes)) {
    if (c.nivel > 3 || c.filialId || c.filialDe) continue;
    const nombreFil = (c.nombre.length > 18 ? c.nombre.split(" ")[0] : c.nombre) + " B";
    let nFinal = nombreFil, k = 2;
    while (Object.values(JG.clubes).some(x => x.nombre === nFinal)) nFinal = nombreFil + " " + (k++);
    const def = [nFinal, c.ciudad, "Ciudad Deportiva " + c.nombre.split(" ")[0], 3, 1, Math.max(50, c.fuerza - 14), c.nombre, c.ccaa];
    const fil = nuevoClub(def, c.nivel === 1 ? "R1G1" : c.nivel === 2 ? "R2G1" : "R2G1");
    fil.inventado = true;
    fil.plantillaGenerada = true;
    fil.soloGestion = true;          // compite en nada: existe para la gestión
    fil.nivel = c.nivel + 2;         // nivel deportivo aproximado del filial
    generarPlantilla(fil, 18);
    generarCantera(fil, 8);
    fil.tactica.formacion = c.tactica.formacion;
    c.filialId = fil.id;
  }
  // plantillas: reales en L1 + Barça Atlètic; procedurales en el resto.
  // Las cesiones reales pueden dejar clubes de 2ª División con pocos jugadores:
  // rellenar hasta un mínimo con procedurales marcados (plantillaGenerada=true).
  cargarPlantillasReales();
  for (const c of Object.values(JG.clubes)) {
    if (c.plantilla.length === 0) {
      generarPlantilla(c, c.nivel === 1 ? 22 : 20);
    } else if (c.plantilla.length < 18 && c.nivel <= 2) {
      // completar por posiciones que falten
      rellenarPlantilla(c, 20);
    }
    if (c.cantera.length === 0) generarCantera(c, 11);   // ~11 iniciales (feedback)
  }
  // ~100 agentes libres al empezar (feedback: mercado de libres con contenido)
  generarLibresIniciales();
  // v2.4: entrenadores para todo el mundo + capitanes
  asignarEntrenadoresMundo();
  for (const c of Object.values(JG.clubes)) elegirCapitanes(c);
  if (config.sustituirNombreClub && config.nombreEquipoInventado) {
    const objetivo = Object.values(JG.clubes).find(c => c.nombre === config.sustituirNombreClub);
    if (objetivo) {
      const inventado = sustituirPorInventado(objetivo.id, config.nombreEquipoInventado, config.ciudadInventada || "Villa Nueva", config.ccaaInventada);
      config.equipoUsuario = inventado.id;
    }
  }
  if (config.equipoUsuario == null && config.equipoUsuarioNombre) {
    const club = Object.values(JG.clubes).find(c => c.nombre === config.equipoUsuarioNombre);
    if (club) config.equipoUsuario = club.id;
  }
  if (config.equipoUsuario != null) {
    JG.clubes[config.equipoUsuario].esUsuario = true;
    JG.clubUsuario = config.equipoUsuario;
    if (JG.dificultad === "dificil") JG.clubes[config.equipoUsuario].directiva.confianza = 50;
    else if (JG.dificultad === "facil") JG.clubes[config.equipoUsuario].directiva.confianza = 80;
  }
  iniciarTemporada();
}

function sustituirPorInventado(clubId, nombre, ciudad, ccaaInv) {
  const c = JG.clubes[clubId];
  for (const id of c.plantilla) JG.jugadores[id].clubId = null;
  c.plantilla = [];
  for (const id of c.cantera) JG.jugadores[id].clubId = null;
  c.cantera = [];
  c.nombre = nombre;
  c.ciudad = ciudad;
  c.ccaa = ccaaInv || "Madrid";
  c.estadio = { nombre: "Estadio " + ciudad, aforo: Math.max(5000, Math.round(c.estadio.aforo * 0.8)), nivel: 1 };
  c.inventado = true;
  c.esUsuario = true;
  c.plantillaGenerada = true;
  c.colores = ["#" + Math.floor(Math.random() * 0xffffff).toString(16).padStart(6, "0").toUpperCase(),
               "#" + Math.floor(Math.random() * 0xffffff).toString(16).padStart(6, "0").toUpperCase()];
  generarPlantilla(c, 20);
  generarCantera(c, 11);
  return c;
}

// ---------- acciones del usuario ----------

function ponerTransferible(clubId, jugadorId, estado) {
  const j = JG.jugadores[jugadorId];
  if (!j || j.clubId !== clubId) return { ok: false, msg: "No encontrado." };
  j.transferible = estado;
  return { ok: true, msg: j.nombre + (estado ? " marcado como transferible." : " retirado del mercado.") };
}

export { iniciarTemporada, nuevaPartida, ponerTransferible, sustituirPorInventado };
