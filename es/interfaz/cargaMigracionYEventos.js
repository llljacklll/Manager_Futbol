// FASES 3-5 — ui.js (19/26). Conversión desde el monolítico
// con cortes en fronteras de declaración VALIDADAS POR PARSER. Paridad:
// tools/test_paridad_logica.js. El juego real carga los monolíticos.
// v15: cabecera de documentación
// Carga de partida (localStorage/IndexedDB) con migraciones secuenciales de esquema versionado, rehidratación de jugadores esqueletizados y eventos globales de la UI.
// Procede del monolítico ui.js (misma lógica, paridad verificada por tests).
// Contenido clave:
//   - aplicarDatosPartida: aplica datos cargados con migraciones por esquema y rehidratación.
//   - migrarEsquema2: migración v2.7→v2.8: reconstruye prensa/rumores y efectos.
//   - cargarPartida: carga desde localStorage.
//   - cargarPartidaIDB: carga desde IndexedDB (prioridad).
//   - rehidratarJugador: reconstruye campos vitales de un jugador esqueletizado.
//   - migrarPartidaV2: migración v1.x→v2.0: indicadores, entrenadores, capitanes, filiales.
//   - iniciarEventos: bind de eventos de arranque.
import { $, iniciarPartida, pintarInicio } from "./baseInterfazYInicio.js";
import { cerrarModal } from "./fichaJugadorYModal.js";
import { avanzarDiaUI } from "./noticiasAjustesYAvanceDia.js";
import { finTemporadaUI, idbDB } from "./persistenciaYFinTemporada.js";
import { jugarMiPartidoUI, miPartidoHoyPendiente } from "./jornadaYPartidoDelUsuario.js";
import { elegirCapitanes, nuevoEntrenador } from "../mundo/index.js";
import { prensaInit } from "../prensa/index.js";
import { CONT, JG, clamp, generarCantera, generarPlantilla, moralPct, nuevoClub, personalidadDe } from "../core/index.js";
;

function aplicarDatosPartida(data) {
  Object.assign(JG, data.JG);
  CONT._pid = data._pid || 5000; CONT._cid = data._cid || 200; CONT._tid = data._tid || 10000;   // v3.3 P8-001: contadores compartidos
  // v2.8 AUD-003: esquema de guardado versionado con migraciones SECUENCIALES.
  // `esquema` es la versión del formato de datos (independiente de la versión
  // comercial del juego); las partidas sin esquema son pre-v2.8 (esquema 0).
  const esquemaAntiguo = data.esquema != null ? data.esquema : 0;
  if (esquemaAntiguo < 1 && data.version !== "2.0") migrarPartidaV2();   // v1.x → v2.0
  if (esquemaAntiguo < 2) migrarEsquema2();    // v2.7 → v2.8: prensa/rumores inicializados
  // v2.7: los esqueletos del guardado mínimo recuperan sus campos vitales
  for (const j of Object.values(JG.jugadores)) {
    if (j.ritmo == null || j.attrs == null) rehidratarJugador(j);
  }
}
// v2.8 AUD-003: migración secuencial 1→2 (v2.7 → v2.8): asegura que la
// prensa y los rumores existen en partidas guardadas antes de la v2.8

function migrarEsquema2() {
  if (!JG.prensa) JG.prensa = {};
  if (!JG.prensa.periodistas) { try { prensaInit(); } catch (e) { /* inicialización perezosa */ } }
  if (!JG.prensa.rumores) JG.prensa.rumores = [];
  for (const j of Object.values(JG.jugadores)) {
    if (j._precioEndurecido == null) j._precioEndurecido = 1;
    if (j._extraSalario == null) j._extraSalario = 0;
  }
}

function cargarPartida() {
  try {
    const raw = localStorage.getItem("managerFE");
    if (!raw) return false;
    const data = JSON.parse(raw);
    if (!data || !data.JG || !data.JG.clubes) return false;
    if (data.version === "1.2") { localStorage.removeItem("managerFE"); return false; }   // incompatible
    aplicarDatosPartida(data);
    return true;
  } catch (e) { return false; }
}
// v2.7: carga asíncrona desde IndexedDB (más reciente que localStorage)

function cargarPartidaIDB() {
  return idbDB().then((db) => {
    if (!db) return false;
    return new Promise((res) => {
      try {
        const rq = db.transaction("saves", "readonly").objectStore("saves").get("principal");
        rq.onsuccess = () => {
          const raw = rq.result;
          if (!raw) return res(false);
          try {
            const data = JSON.parse(raw);
            if (data && data.JG && data.JG.clubes) {
              aplicarDatosPartida(data);
              return res(true);
            }
          } catch (e) { }
          res(false);
        };
        rq.onerror = () => res(false);
      } catch (e) { res(false); }
    });
  });
}
// v2.7: reconstruir un jugador esqueletizado por el guardado mínimo
// v2.8 AUD-008: si el esqueleto conserva attrs/personalidad (ver
// compactarJGParaGuardado), se usan; el 55 genérico solo aplica cuando el
// dato no existía de verdad (nunca degrada a un jugador real).

function rehidratarJugador(j) {
  const base = { ritmo: 60, energia: 100, moral: 5, moralPct: 50, confianza: 50, forma: 50,
    pj: 0, minutos: 0, goles: 0, asist: 0, tarjetasA: 0, tarjetasR: 0, lesionDias: 0,
    sancionPartidos: 0, notas: [], golesTemporadaAnterior: null, _grlBase: j.mediaBase,
    attrs: null, personalidad: null };
  for (const k of Object.keys(base)) {
    if (j[k] == null) j[k] = base[k];
  }
  if (!j.attrs) {
    // attrs derivados de la media real (no un 55 plano): variación por posición
    const m = j.mediaBase != null ? j.mediaBase : 55;
    const esp = { POR: { def: 8, tir: -12 }, DFC: { def: 8, tir: -8 }, LD: { pac: 5, tir: -6 }, LI: { pac: 5, tir: -6 },
      MCD: { def: 6, tir: -5 }, MC: {}, MP: { pas: 6, def: -6 }, EI: { pac: 6, def: -8 }, ED: { pac: 6, def: -8 }, DC: { tir: 7, def: -10 } }[j.pos] || {};
    j.attrs = {
      pac: Math.round(clamp(m + (esp.pac || 0), 30, 95)),
      tir: Math.round(clamp(m + (esp.tir || 0), 30, 95)),
      pas: Math.round(clamp(m + (esp.pas || 0), 30, 95)),
      reg: Math.round(clamp(m + (esp.reg || 0), 30, 95)),
      def: Math.round(clamp(m + (esp.def || 0), 30, 95)),
      fis: Math.round(clamp(m + (esp.fis || 0), 30, 95)),
    };
  }
  if (j.personalidad == null) personalidadDe(j);
  return j;
}
// migración v1.x → v2.0: rellena lo nuevo sin perder el progreso

function migrarPartidaV2() {
  for (const j of Object.values(JG.jugadores)) {
    // indicadores v2.1
    if (j.moralPct == null) j.moralPct = Math.round(clamp((j.moral != null ? j.moral : 5) * 10, 0, 100));
    if (j.confianza == null) j.confianza = clamp(50 + (j.forma != null ? (j.forma - 50) * 0.5 : 0), 5, 95);
    if (j.ritmoComp == null) j.ritmoComp = j.pj > 3 ? 70 : 45;
    if (j._grlBase == null) j._grlBase = j.mediaBase;
    if (j.personalidad == null) personalidadDe(j);
  }
  for (const c of Object.values(JG.clubes)) {
    if (!c.entrenador) c.entrenador = nuevoEntrenador(c.nivel);
    if (c.capitan == null) elegirCapitanes(c);
    // filiales globales para quien no tenga (nivel 1-3)
    if ((c.nivel <= 3) && !c.filialId && !c.filialDe) {
      const nombreFil = (c.nombre.length > 18 ? c.nombre.split(" ")[0] : c.nombre) + " B";
      let nFinal = nombreFil, k = 2;
      while (Object.values(JG.clubes).some(x => x.nombre === nFinal)) nFinal = nombreFil + " " + (k++);
      const def = [nFinal, c.ciudad, "Ciudad Deportiva " + c.nombre.split(" ")[0], 3, 1, Math.max(50, c.fuerza - 14), c.nombre, c.ccaa];
      const fil = nuevoClub(def, c.nivel === 1 ? "R1G1" : "R2G1");
      fil.inventado = true;
      fil.plantillaGenerada = true;
      fil.soloGestion = true;
      fil.nivel = c.nivel + 2;
      generarPlantilla(fil, 18);
      generarCantera(fil, 8);
      c.filialId = fil.id;
    }
  }
}

// ---------- eventos ----------

function iniciarEventos() {
  $("inpBuscar").oninput = pintarInicio;
  $("chkInventado").onchange = e => { $("boxInventado").style.display = e.target.checked ? "block" : "none"; };
  $("btnEmpezar").onclick = iniciarPartida;
  // v3.2: botón único de avance — decide según el día (¿hoy juego?)
  $("btnAvanzarUnico").onclick = () => {
    if (miPartidoHoyPendiente()) jugarMiPartidoUI();
    else avanzarDiaUI();
  };
  $("btnFinTemp").onclick = finTemporadaUI;
  $("modal").onclick = e => { if (e.target === $("modal")) cerrarModal(); };
  document.addEventListener("keydown", e => { if (e.key === "Escape") cerrarModal(); });
}

// ---------- arranque ----------
// (arranque trasladado a es/app/arranque.js — invocación explícita)

// ---------- VISTA: entrenamientos (v1.4) ----------

export { aplicarDatosPartida, cargarPartida, cargarPartidaIDB, iniciarEventos, migrarEsquema2, migrarPartidaV2, rehidratarJugador };
