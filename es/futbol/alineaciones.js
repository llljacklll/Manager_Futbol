// FASE 1 — futbol/alineaciones.js (reorganización por responsabilidad).
// Cuerpos copiados VERBATIM de su fichero de origen (ver docs/auditoria/FUNCIONES_F1.json).
// El juego real sigue cargando los monolíticos; paridad verificada por tests.

// v15: cabecera de documentación
// Cálculo del once y banquillo: prioriza once del usuario (V3 o clásico) y si no selección automática por huecos con emergencias.
// Procede del monolítico engine2.js (misma lógica, paridad verificada por tests).
// Contenido clave:
//   - alineacion: arma el once: onceV3/onceManual del usuario o automático por huecos con emergencias.
//   - completarAlineacion: construye el banquillo de 9 cubriendo cada puesto del once.
//   - estrellasRelativas: 0,5-5★ relativas entre el peor y el mejor once del juego (cacheado).
//   - factorPosicion: factor de rendimiento al jugar fuera de posición (secundaria 1, afín 0.97, POR 0.55).
//   - fuerzaOnce: fuerza del once: media efectiva × factor posición + ciudad deportiva + localía.
//   - huecosDelClub: huecos efectivos del club (huecosCustom editados o formación base).
import { JG, POS_AFIN, POS_LINEA, clamp, disponible, mediaEfectiva } from "../core/index.js";
import { ROL_AFIN, ROL_POS } from "./constantesTacticas.js";
import { obtenerHuecosFormacion } from "./huecosFormacion.js";
import { normalizarTacticaV3 } from "./normalizarTactica.js";

function alineacion(club) {
  // normalizar táctica v3 (partidas antiguas / clubes IA recién creados)
  club.tactica = normalizarTacticaV3(club.tactica);
  const huecos = huecosDelClub(club);
  // disponibles: propios no cedidos + cedidos que llegan (cedidoDe)
  const disp = club.plantilla
    .map(id => JG.jugadores[id])
    .filter(j => j && j.cedidoA == null && disponible(j));
  const ordenados = disp.slice().sort((a, b) => mediaEfectiva(b) - mediaEfectiva(a));
  const puestosJugados = (ids) => ids.map((id, i) => {
    const h = huecos[i];
    const j = JG.jugadores[id];
    // el hueco manda; si el jugador ya juega esa posición natural, sin repo
    return j && j.pos === ROL_POS[h.rol] ? null : ROL_POS[h.rol];
  });

  // --- A) once V3: [{id, hueco}] guardado por la pantalla táctica ---
  if (club.esUsuario && club.tactica.onceV3 && club.tactica.onceV3.length === 11) {
    const ids = [];
    const usados = new Set();
    let valido = true;
    for (const e of club.tactica.onceV3) {
      const j = JG.jugadores[e && e.id];
      if (!j || !disp.some(d => d.id === e.id) || usados.has(e.id)) { valido = false; break; }
      ids.push(e.id);
      usados.add(e.id);
    }
    if (valido) {
      const repos = {};
      ids.forEach((id, i) => {
        const j = JG.jugadores[id];
        if (j.pos !== ROL_POS[huecos[i].rol]) repos[id] = ROL_POS[huecos[i].rol];
      });
      return completarAlineacion(club, ids, huecos, repos, true, disp, ordenados);
    }
  }

  // --- B) once manual clásico (v2.x): ids; cada uno hereda el hueco i ---
  if (club.esUsuario && club.tactica.onceManual && club.tactica.onceManual.length === 11) {
    const ids = [];
    const usados = new Set();
    for (const id of club.tactica.onceManual) {
      const j = JG.jugadores[id];
      if (j && disp.some(d => d.id === id) && !usados.has(id)) {
        ids.push(id);
        usados.add(id);
      }
    }
    if (ids.length === 11) {
      const repos = {};
      ids.forEach((id, i) => {
        const j = JG.jugadores[id];
        if (j.pos !== ROL_POS[huecos[i].rol]) repos[id] = ROL_POS[huecos[i].rol];
      });
      return completarAlineacion(club, ids, huecos, repos, true, disp, ordenados);
    }
  }

  // --- C) automático por huecos: el mejor jugador para cada ROL ---
  const ids = new Array(11).fill(null);
  const usados = new Set();
  const valorJugador = (j, h) => {
    // calidad en el rol: natural > secundaria > afin > con penalización
    const pos = ROL_POS[h.rol];
    return mediaEfectiva(j) * factorPosicion(j, pos);
  };
  // 1) portero
  const por = ordenados.find(j => j.pos === "POR");
  if (por) { ids[0] = por.id; usados.add(por.id); }
  else if (ordenados[0]) { ids[0] = ordenados[0].id; usados.add(ordenados[0].id); }
  // 2) cada hueco de campo: el mejor candidato natural/secundario/afín
  for (let i = 1; i < 11; i++) {
    const h = huecos[i];
    const pos = ROL_POS[h.rol];
    const afin = ROL_AFIN[h.rol] || [];
    let cand = ordenados.find(j => !usados.has(j.id) && j.pos === pos)
      || ordenados.find(j => !usados.has(j.id) && (j.posicionesAlt || []).includes(pos))
      || ordenados.find(j => !usados.has(j.id) && afin.includes(j.pos));
    if (!cand) cand = ordenados.find(j => !usados.has(j.id));
    if (cand) { ids[i] = cand.id; usados.add(cand.id); }
  }
  // 3) emergencias: lesionados leves y canteranos
  if (ids.some(x => x == null)) {
    const lesionadosLeves = club.plantilla.map(id => JG.jugadores[id])
      .filter(j => j && j.cedidoA == null && j.lesionDias > 0 && j.lesionDias <= 5 && !usados.has(j.id))
      .sort((a, b) => b.mediaBase - a.mediaBase);
    for (const j of lesionadosLeves) {
      const ix = ids.indexOf(null);
      if (ix < 0) break;
      ids[ix] = j.id; usados.add(j.id);
    }
  }
  if (ids.some(x => x == null) && club.cantera && club.cantera.length) {
    for (const cid of club.cantera) {
      const ix = ids.indexOf(null);
      if (ix < 0) break;
      const j = JG.jugadores[cid];
      if (j && !usados.has(cid)) { ids[ix] = cid; usados.add(cid); }
    }
  }
  // 4) huecos imposibles de cubrir: rellenar con lo que quede (garantía)
  if (ids.some(x => x == null)) {
    for (let i = 0; i < 11; i++) {
      if (ids[i] != null) continue;
      const j = ordenados.find(x => !usados.has(x.id));
      if (!j) break;
      ids[i] = j.id; usados.add(j.id);
    }
  }
  const repos = {};
  ids.forEach((id, i) => {
    if (id == null) return;
    const j = JG.jugadores[id];
    if (j && j.pos !== ROL_POS[huecos[i].rol]) repos[id] = ROL_POS[huecos[i].rol];
  });
  return completarAlineacion(club, ids, huecos, repos, false, disp, ordenados);
}

// banquillo: MEJORES DISPONIBLES no usados (estructura propia, sin
// contadores compartidos con los titulares — AUD-TAC-003)

function completarAlineacion(club, ids, huecos, repos, manual, disp, ordenados) {
  const usados = new Set(ids.filter(x => x != null));
  const resto = ordenados.filter(j => !usados.has(j.id));
  const banquillo = [];
  // v4.1: banquillo que CUBRE cada puesto del once (portero + un suplente natural
  // o secundario de cada puesto distinto) para que los cambios sean siempre
  // entre jugadores del mismo puesto; el resto, los mejores sobrantes.
  const porSup = resto.find(j => j.pos === "POR");
  if (porSup) banquillo.push(porSup.id);
  const posOnce = [];
  for (const h of huecos) { const ps = ROL_POS[h.rol]; if (ps !== "POR" && !posOnce.includes(ps)) posOnce.push(ps); }
  for (const ps of posOnce) {
    const cand = resto.find(j => !banquillo.includes(j.id) && j.pos === ps)
      || resto.find(j => !banquillo.includes(j.id) && (j.posicionesAlt || []).includes(ps));
    if (cand) banquillo.push(cand.id);
  }
  for (const j of resto) {
    if (banquillo.length >= 9) break;
    if (!banquillo.includes(j.id)) banquillo.push(j.id);
  }
  return {
    once: ids, suplentes: banquillo, repos, manual,
    huecos, puestos: huecos.map(h => ROL_POS[h.rol]),
    posiciones: huecos.map(h => ({ x: h.x, y: h.y })),
  };
}

// factor por jugar fuera de posición (más fino con 10 posiciones)

function estrellasRelativas(club) {
  if (!JG._mediaEstrellas) {
    // cachear una vez por estado: media del once de todos los clubes
    const medias = [];
    for (const c of Object.values(JG.clubes)) {
      const ids = alineacion(c).once;
      if (ids.length === 11) {
        medias.push(ids.reduce((s, id) => s + mediaEfectiva(JG.jugadores[id]), 0) / 11);
      }
    }
    if (medias.length < 2) return 0;
    JG._mediaEstrellas = { min: Math.min(...medias), max: Math.max(...medias) };
  }
  const { min, max } = JG._mediaEstrellas;
  const ids = alineacion(club).once;
  if (ids.length !== 11) return 0.5;
  const media = ids.reduce((s, id) => s + mediaEfectiva(JG.jugadores[id]), 0) / 11;
  const t = clamp((media - min) / Math.max(0.01, max - min), 0, 1);
  return clamp(0.5 + t * 4.5, 0.5, 5);   // 0,5 a 5
}

// completa una plantilla corta (por cesiones reales) hasta n jugadores,
// respetando la estructura por posiciones

function factorPosicion(j, posJugada) {
  if (!posJugada || posJugada === j.pos) return 1;
  if ((j.posicionesAlt || []).includes(posJugada)) return 1;
  if (posJugada === "POR" || j.pos === "POR") return 0.55;
  const dl = Math.abs((POS_LINEA[j.pos] ?? 2) - (POS_LINEA[posJugada] ?? 2));
  const afin = (POS_AFIN[posJugada] || []).includes(j.pos);
  if (dl === 0) return afin ? 0.96 : 0.92;
  if (dl === 1) return afin ? 0.90 : 0.84;
  if (dl === 2) return 0.74;
  return 0.62;
}

function fuerzaOnce(club, alin, esLocal) {
  if (!alin) alin = alineacion(club);
  const vals = alin.once.map(id => {
    const j = JG.jugadores[id];
    return mediaEfectiva(j) * factorPosicion(j, alin.repos[id]);
  });
  const media = vals.length ? vals.reduce((x, y) => x + y, 0) / vals.length : 40;
  const bonusInstal = (club.instalaciones.ciudadDeportiva.nivel - 5) * 0.3;
  return media + bonusInstal + (esLocal ? 2.2 : 0);
}
// v3: ajusteTactico() eliminado — era código muerto; la mentalidad y la
// presión actúan ahora DIRECTAMENTE en el motor (avanceRol, presionEn,
// destinoDefensor, desgaste).

function huecosDelClub(club) {
  if (club.tactica && club.tactica.huecosCustom && club.tactica.huecosCustom.length === 11) {
    const ALIAS_ROL = { mi: "mc", md: "mc", mco: "mp", box: "mc", org: "mp", seg: "dc", carr: "mc", dfcLib: "dfc", lib: "por" }; // v18: roles históricos → motor
    return club.tactica.huecosCustom.map((h, i) => ({
      indice: i, rol: ALIAS_ROL[h.rol] || h.rol, x: h.x, y: h.y,
      lado: h.x > 62 ? "d" : h.x < 38 ? "i" : "c",
    }));
  }
  return obtenerHuecosFormacion(club.tactica.formacion);
}

export { alineacion, completarAlineacion, estrellasRelativas, factorPosicion, fuerzaOnce, huecosDelClub };
