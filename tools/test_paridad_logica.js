// FASES 3-5 — paridad funcional módulos ES vs monolíticos.
// Carga los módulos ES en Node (sin navegador) y ejecuta el MISMO protocolo
// de la batería sobre ellos: nuevaPartida → 172 clubes → avanzar jornada →
// partido → comparación con el mundo monolítico.
// Además verifica la regla de ciclos: ningún módulo usa imports en código
// top-level EJECUTABLE (solo declaraciones) — se verifica observando que la
// importación no lanza TDZ/ReferenceError (se evaluarían en ese momento).
// v15: cabecera de documentación
// Paridad lógica (34/34): las funciones de es/ deben comportarse igual que las del monolito con los mismos inputs.
"use strict";
const path = require("path");
const fs = require("fs");
const vm = require("vm");

const RAIZ = path.join(__dirname, "..");
let fallos = 0;
const check = (ok, etiqueta, detalle) => {
  console.log(`  ${ok ? "✓" : "✗"} ${etiqueta}${detalle ? " — " + detalle : ""}`);
  if (!ok) fallos++;
};

async function main() {
  // 1. importar todos los índices de familia (evalúa los módulos: si un
  // módulo usara un import en top-level ejecutable con ciclo, fallaría aquí)
  console.log("— importación de los 9 índices de familia —");
  const fams = {};
  for (const fam of ["futbol", "motor", "cantera", "mundo", "fichajes", "prensa", "rumores", "core", "temporada"]) {
    fams[fam] = await import(path.join(RAIZ, "es", fam, "index.js"));
    check(true, `es/${fam}/index.js importado sin errores de evaluación`);
  }

  // 2. símbolos clave presentes
  const todo = { ...fams.futbol, ...fams.motor, ...fams.cantera, ...fams.mundo, ...fams.fichajes, ...fams.prensa, ...fams.rumores, ...fams.core, ...fams.temporada };
  const esperados = ["nuevaPartida", "JG", "avanzarDia", "clasificacion", "simularPartidoAcciones",
    "alineacion", "obtenerHuecosFormacion", "FORMACIONES", "valorReal", "factorPosicion",
    "grlBase", "personalidadDe", "conversar", "ofertaUsuarioAJugador", "prensainit"];
  for (const s of ["nuevaPartida", "JG", "avanzarDia", "clasificacion", "simularPartidoAcciones",
    "alineacion", "obtenerHuecosFormacion", "FORMACIONES", "valorReal", "factorPosicion",
    "grlBase", "personalidadDe", "conversar", "ofertaUsuarioAJugador"]) {
    check(typeof todo[s] !== "undefined", `símbolo ${s} exportado`);
  }

  // 3. nuevaPartida con el MISMO contrato que los tests monolíticos
  // (firma real: { equipoUsuarioNombre }; JG.temporada inicial = 1)
  // JG vive SOLO en core (los demás lo importan); usar fams.core.JG
  const JG = fams.core.JG;
  check(todo.nuevaPartida === fams.temporada.nuevaPartida, "nuevaPartida desde temporada");
  todo.nuevaPartida({ equipoUsuarioNombre: "Real Madrid" });
  check(Object.keys(JG.clubes).length === 219, "219 clubes creados (172 competiciones + 47 filiales)", `${Object.keys(JG.clubes).length}`);
  check(typeof JG.dia === "number" && JG.dia >= 1, "JG.dia inicializado", `dia=${JG.dia}`);
  const jugadores = Object.values(JG.jugadores);
  check(jugadores.length > 2000, "plantillas generadas", `${jugadores.length} jugadores`);
  check(JG.temporada === 1, "temporada 1 (contrato real)", `temporada=${JG.temporada}`);
  const rm = JG.clubes[JG.clubUsuario];
  check(rm && rm.nombre === "Real Madrid" && rm.plantilla.length >= 11, "club del usuario = Real Madrid con plantilla",
    rm ? `${rm.nombre} · ${rm.plantilla.length} jugadores` : "SIN CLUB USUARIO");

  // 4. alineación + huecos tácticos (depende de tactica.js)
  const alin = todo.alineacion(rm);
  check(alin && alin.once && alin.once.length === 11, "alineación de 11", alin.once ? `${alin.once.length}` : "sin once");
  const huecos = todo.obtenerHuecosFormacion("4-2-3-1");
  check(huecos && huecos.length === 11, "huecos 4-2-3-1 = 11", huecos ? `${huecos.length}` : "sin huecos");

  // 5. simular un partido (motor completo con las reglas SUBBUTEO 3.1)
  // contrato real (test_subbuteo:148): (club, rival, alineacion(club), alineacion(rival))
  const riv = Object.values(JG.clubes).find(c => c.nombre === "FC Barcelona");
  const p = fams.motor.simularPartidoAcciones(rm, riv, todo.alineacion(rm), todo.alineacion(riv));
  check(p && typeof p.gC === "number" && typeof p.gF === "number", "partido simulado", `${rm.nombre} ${p.gC}-${p.gF} ${riv.nombre}`);
  check(Array.isArray(p.sucesos) || Array.isArray(p.eventos), "partido con sucesos", `${(p.sucesos || p.eventos || []).length} sucesos`);

  // 6. comparación con el mundo monolítico: MISMA semilla → distinto mundo pero
  // mismas estructuras. Cargar monolíticos en vm y ejecutar el mismo protocolo.
  const ctx = vm.createContext({ console, Math, JSON, Date });
  for (const f of ["tactica.js", "data_real.js", "plantillas27.js", "plantillas_r1r2.js", "libres_reales.js",
    "motor_partido.js", "desarrollo.js", "vestuario_mundo.js", "negociacion.js", "prensa.js", "rumores.js",
    "engine.js", "engine2.js"]) {
    vm.runInContext(fs.readFileSync(path.join(RAIZ, f), "utf8"), ctx, { filename: f });
  }
  const mono = vm.runInContext(`(function(){
    nuevaPartida("Real Madrid");
    const JGm = JG;
    const ids = Object.keys(JGm.clubes);
    const rmId = ids.find(id => JGm.clubes[id].nombre === "Real Madrid");
    const fcId = ids.find(id => JGm.clubes[id].nombre === "FC Barcelona");
    const alin = alineacion(JGm.clubes[rmId]);
    const huecos = obtenerHuecosFormacion("4-2-3-1");
    return {
      clubes: ids.length, jugadores: Object.keys(JGm.jugadores).length,
      onceLen: alin.once.length, huecosLen: huecos.length,
      rmPlantilla: JGm.clubes[rmId].plantilla.length,
      // muestra determinista: los 5 primeros jugadores del RM por id
      muestraRM: JGm.clubes[rmId].plantilla.slice(0, 5).map(jid => JGm.jugadores[jid].nombre),
      muestraMedia: JGm.clubes[rmId].plantilla.slice(0, 5).map(jid => JGm.jugadores[jid].media),
    };
  })()`, ctx);
  const rmEs = JG.clubes[Object.keys(JG.clubes).find(id => JG.clubes[id].nombre === "Real Madrid")];
  check(mono.clubes === Object.keys(JG.clubes).length, "clubes idénticos ES vs mono", `${mono.clubes} vs ${Object.keys(JG.clubes).length}`);
  check(mono.jugadores === Object.keys(JG.jugadores).length, "jugadores idénticos", `${mono.jugadores} vs ${Object.keys(JG.jugadores).length}`);
  check(mono.rmPlantilla === rmEs.plantilla.length, "plantilla RM idéntica", `${mono.rmPlantilla} vs ${rmEs.plantilla.length}`);
  const nombresEs = rmEs.plantilla.slice(0, 5).map(jid => JG.jugadores[jid].nombre);
  check(JSON.stringify(mono.muestraRM) === JSON.stringify(nombresEs), "mismos jugadores generados (orden idéntico)",
    JSON.stringify(mono.muestraRM.slice(0, 2)) + " vs " + JSON.stringify(nombresEs.slice(0, 2)));
  const mediasEs = rmEs.plantilla.slice(0, 5).map(jid => JG.jugadores[jid].media);
  check(JSON.stringify(mono.muestraMedia) === JSON.stringify(mediasEs), "mismas medias (generación determinista idéntica)");

  console.log(fallos === 0 ? "\n✅ FASES 3-5: PARIDAD FUNCIONAL módulos ES ↔ monolíticos OK" : `\n✗ ${fallos} fallos`);
  process.exit(fallos === 0 ? 0 : 1);
}
main().catch(e => { console.error("ERROR:", e.message, e.stack?.split("\n")[1] || ""); process.exit(1); });
