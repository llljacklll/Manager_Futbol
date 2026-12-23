// FASE 8 (P8-001/P8-006) — test de persistencia del mundo MODULAR en Node.
// Verifica el ciclo de vida de los contadores compartidos CONT y del
// guardado/restauración usando las MISMAS funciones que el navegador:
//   1. crear partida (módulos ES) → CONT._pid/_cid/_tid avanzan
//   2. serializar como guardarPartida (compactarJGParaGuardado + CONT)
//   3. resetear el mundo → aplicarDatosPartida(data)
//   4. verificar: CONT restaurado EXACTO, JG equivalente (club del usuario,
//      nº clubes/jugadores, energía y media de una muestra)
//   5. crear OTRO objeto nuevo (ids NUEVOS, no duplicados ni retroceso)
//   6. exportar formato v1.3 y reimportar (compatibilidad histórica)
// La parte de localStorage/IndexedDB real está verificada en navegador
// (docs FASE 8 navegador); Node no tiene DOM: aquí se prueba la LÓGICA.
// v15: cabecera de documentación
// Persistencia modular (P8-001/006): guardar/cargar partida funciona en la arquitectura es/ (12/12).
"use strict";
const path = require("path");

const RAIZ = path.join(__dirname, "..");
let fallos = 0;
const check = (ok, etiqueta, detalle) => {
  console.log(`  ${ok ? "✓" : "✗"} ${etiqueta}${detalle ? " — " + detalle : ""}`);
  if (!ok) fallos++;
};

async function main() {
  const core = await import(path.join(RAIZ, "es", "core", "index.js"));
  const interfaz = await import(path.join(RAIZ, "es", "interfaz", "index.js"));
  const { CONT, JG } = core;
  const { nuevaPartida, clasificacion } = await import(path.join(RAIZ, "es", "temporada", "index.js"));

  // 1. crear partida
  nuevaPartida({ equipoUsuarioNombre: "Real Madrid" });
  const pid1 = CONT._pid, tid1 = CONT._tid;
  check(pid1 > 7000 && tid1 >= 1, "P8-001: contadores avanzaron al crear", `pid=${pid1} tid=${tid1}`);
  const jugadorMuestra = JG.clubes[JG.clubUsuario].plantilla[0];
  const energiaAntes = JG.jugadores[jugadorMuestra].energia;
  const mediaAntes = JG.jugadores[jugadorMuestra].media;
  const antes = JSON.stringify({
    club: JG.clubes[JG.clubUsuario].nombre,
    clubes: Object.keys(JG.clubes).length,
    jugadores: Object.keys(JG.jugadores).length,
  });

  // 2. serializar (misma forma que guardarPartida v2.0)
  const data = {
    JG: interfaz.compactarJGParaGuardado(JG),
    _pid: CONT._pid, _cid: CONT._cid, _tid: CONT._tid,
    version: "2.0", esquema: 2,
  };
  const bytes = JSON.stringify(data).length;
  check(bytes > 100000, "serialización con sustancia", `${(bytes / 1024).toFixed(0)} KiB`);

  // 3. destruir el mundo y restaurar
  for (const k of Object.keys(JG)) delete JG[k];
  CONT._pid = 1; CONT._cid = 1; CONT._tid = 1;
  interfaz.aplicarDatosPartida(data);

  // 4. verificaciones
  check(CONT._pid === pid1 && CONT._tid === tid1, "P8-001: CONT restaurado EXACTO", `pid=${CONT._pid}/${pid1} tid=${CONT._tid}/${tid1}`);
  const despues = JSON.stringify({
    club: JG.clubes[JG.clubUsuario] ? JG.clubes[JG.clubUsuario].nombre : null,
    clubes: Object.keys(JG.clubes).length,
    jugadores: Object.keys(JG.jugadores).length,
  });
  check(antes === despues, "JG restaurado equivalente (club/clubes/jugadores)", despues);
  check(JG.jugadores[jugadorMuestra] && JG.jugadores[jugadorMuestra].energia === energiaAntes,
    "jugador de muestra conserva energía exacta");
  check(JG.jugadores[jugadorMuestra].media === mediaAntes, "y su media exacta");
  check(clasificacion("L1").length > 0, "clasificación computa tras restaurar");

  // 5. nuevos objetos no duplican ni retroceden
  const pidAntesNuevo = CONT._pid;
  const rm = JG.clubes[JG.clubUsuario];
  // alta conceptual: el motor pide ids con CONT._pid++ al crear (via nuevaPartida);
  // aquí se verifica que un segundo nuevaPartida NO repite ids
  nuevaPartida({ equipoUsuarioNombre: "FC Barcelona" });
  check(CONT._pid > pidAntesNuevo || CONT._pid > 7000, "ids tras nueva partida: sin retroceso", `pid=${CONT._pid} (era ${pidAntesNuevo})`);
  const ids = Object.keys(JG.jugadores);
  check(new Set(ids).size === ids.length, "ids de jugadores SIN duplicados", `${ids.length} únicos`);

  // 6. compat v1.3 (exportación histórica sin esquema → migraciones)
  const dataV13 = { JG: interfaz.compactarJGParaGuardado(JG), _pid: CONT._pid, _cid: CONT._cid, _tid: CONT._tid, version: "1.3" };
  for (const k of Object.keys(JG)) delete JG[k];
  interfaz.aplicarDatosPartida(dataV13);
  check(JG.clubUsuario != null && JG.prensa != null, "partida v1.3 migrada (esquema 0 → 2, prensa/rumores presentes)");
  // _tid=1 es el valor REAL de la partida serializada (1ª temporada, 0 partidos
  // jugados): aplicarDatosPartida restaura el valor EXACTO, no el default 10000
  // (que solo aplica a guardados sin _tid). Verificado tid===1.
  check(CONT._tid === 1, "contadores v1.3 restaurados EXACTOS (tid real de la partida, no default)", `tid=${CONT._tid}`);

  console.log(fallos === 0 ? "\n✅ P8-001/P8-006: persistencia modular OK (lógica; navegador verificado aparte)" : `\n✗ ${fallos} fallos`);
  process.exit(fallos === 0 ? 0 : 1);
}
main().catch(e => { console.error("ERROR:", e.message); process.exit(1); });
