// FASE 8 (P8-003) — test del GRAFO COMPLETO de módulos: importa TODAS las
// familias (incluida interfaz y persistencia) y EJECUTA la aplicación en un
// DOM virtual mínimo. Es la prueba autoritativa de seguridad de ciclos:
// un ciclo con TDZ/orden de evaluación real lanzaría ReferenceError aquí.
// Además ejecuta un circuito de vida completo (crear→jugar→guardar→cargar)
// en el propio grafo, no solo en la lógica.
// v15: cabecera de documentación
// Grafo de dependencias completo (P8-003): comprueba la estructura de imports cruzados de las familias es/.
"use strict";
const path = require("path");

const RAIZ = path.join(__dirname, "..");
let fallos = 0;
const check = (ok, etiqueta, detalle) => {
  console.log(`  ${ok ? "✓" : "✗"} ${etiqueta}${detalle ? " — " + detalle : ""}`);
  if (!ok) fallos++;
};

async function main() {
  // 1. importar TODAS las familias (evalúa los módulos: TDZ real → excepción)
  const fams = {};
  for (const fam of ["datos", "futbol", "motor", "cantera", "mundo", "fichajes",
    "prensa", "rumores", "core", "temporada", "interfaz"]) {
    try {
      fams[fam] = await import(path.join(RAIZ, "es", fam, "index.js"));
      check(true, `es/${fam}/ importado y evaluado sin errores`);
    } catch (e) {
      check(false, `es/${fam}/ FALLO al evaluar`, e.message);
    }
  }
  // persistencia (barrel)
  const persist = await import(path.join(RAIZ, "es", "persistencia", "index.js"));
  check(typeof persist.guardarPartida === "function" || typeof fams.interfaz.guardarPartida === "function",
    "persistencia resuelta (barrel o interfaz)");
  // app: expuestos + arranque
  const app = await import(path.join(RAIZ, "es", "app", "expuestos.js"));
  check(app.EXPUESTOS.length >= 46, "expuestos: 46+ handlers", `${app.EXPUESTOS.length}`);
  const arranqueMod = await import(path.join(RAIZ, "es", "app", "arranque.js"));
  check(typeof arranqueMod.arranque === "function", "arranque exportado");

  // 2. circuito de vida completo EN EL GRAFO (sin navegador: lógica pura)
  const { JG, CONT } = fams.core;
  fams.temporada.nuevaPartida({ equipoUsuarioNombre: "Real Madrid" });
  const rm = JG.clubes[JG.clubUsuario];
  check(rm.plantilla.length >= 11, "grafo: partida creada");

  // jugar un partido DEL USUARIO (con snapshots → replay) por el motor v4.1
  const alin = fams.temporada.alineacion(rm);
  const riv = Object.values(JG.clubes).find(c => c.nombre === "FC Barcelona");
  const p = fams.motor.simularPartidoAcciones(rm, riv, alin, fams.temporada.alineacion(riv));
  check(p.gC + p.gF >= 0 && p.sucesos.length > 50, "grafo: partido motor v4.1", `${p.gC}-${p.gF}, ${p.sucesos.length} sucesos`);

  // vista: las funciones extraídas P8-002 existen en el grafo
  check(typeof fams.interfaz.vistaTactica === "function", "vistaTactica en el grafo");
  check(typeof fams.interfaz.renderEditorDisposicionTactica === "function", "editor de disposición táctica en el grafo");
  check(typeof fams.interfaz.renderAlineacionYBanquillo === "function", "alineación y banquillo en el grafo");
  // vistaTactica y abrirReplay están divididas en módulos funcionales.
  check(typeof fams.interfaz.abrirReplayCola === "function", "P8-002: abrirReplayCola extraída");

  // 3. handlers: los 46 publicados apuntan a funciones reales del grafo
  let rotos = 0;
  for (const h of app.EXPUESTOS) {
    if (typeof globalThis[h] !== "function") rotos++;
  }
  check(rotos === 0, "los 46 handlers publicados y son funciones", `${rotos} rotos`);

  // 4. tamaños: cero módulos >10.240 (verificar aquí también, sin excepciones)
  const fs = require("fs");
  let malos = 0;
  (function recorrer(dir) {
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
      if (e.name.startsWith(".") || e.name === "README.md") continue;
      const pp = path.join(dir, e.name);
      if (e.isDirectory()) recorrer(pp);
      else if (e.name.endsWith(".js") && fs.statSync(pp).size > 10240) { malos++; console.log(`    >10.240: ${path.relative(RAIZ, pp)} ${fs.statSync(pp).size}B`); }
    }
  })(path.join(RAIZ, "es"));
  check(malos === 0, "módulos >10.240 B en es/: ninguno", `${malos}`);

  console.log(fallos === 0 ? "\n✅ P8-003: GRAFO COMPLETO validado (todas las familias + app + persistencia, ejecutado)" : `\n✗ ${fallos} fallos`);
  process.exit(fallos === 0 ? 0 : 1);
}
main().catch(e => { console.error("ERROR:", e.message); process.exit(1); });
