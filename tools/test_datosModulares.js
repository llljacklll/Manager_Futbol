// FASE 2 — test de paridad de TODOS los módulos de datos es/datos/ contra
// los monolíticos. Compara cada símbolo exportado por es/datos/index.js con
// su homólogo cargado de los monolíticos en un vm aislado: igualdad profunda
// por valor (JSON) — un solo byte divergente falla el test.
// v15: cabecera de documentación
// Paridad de datos (19/19): los módulos es/datos deben exportar exactamente lo mismo que los monolitos de datos.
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
  const es = await import(path.join(RAIZ, "es", "datos", "index.js"));

  // monolíticos en vm (solo los de datos)
  const ctx = vm.createContext({ console, module: undefined });
  for (const f of ["data_real.js", "plantillas27.js", "plantillas_r1r2.js", "libres_reales.js"]) {
    vm.runInContext(fs.readFileSync(path.join(RAIZ, f), "utf8"), ctx, { filename: f });
  }

  const comparar = (simbolo, fuente) => {
    const mono = vm.runInContext(simbolo, ctx);
    const mod = es[simbolo];
    check(JSON.stringify(mod) === JSON.stringify(mono), `${simbolo} idéntico (${fuente})`,
      JSON.stringify(mod) === JSON.stringify(mono) ? `${Array.isArray(mono) ? mono.length + " filas" : Object.keys(mono).length + " claves"}` : "DIVERGENTE");
  };

  comparar("LIBRES_2026", "libres_reales.js");
  comparar("LA_LIGA", "data_real.js");
  comparar("SEGUNDA_DIV", "data_real.js");
  for (const g of ["PRIMERA_RFEF_G1", "PRIMERA_RFEF_G2", "SEGUNDA_RFEF_G1", "SEGUNDA_RFEF_G2", "SEGUNDA_RFEF_G3", "SEGUNDA_RFEF_G4", "SEGUNDA_RFEF_G5"]) {
    comparar(g, "data_real.js");
  }
  comparar("COMPETICIONES", "data_real.js");
  comparar("EQUIPOS_POR_COMP", "data_real.js");
  comparar("PLANTILLAS_L1", "plantillas27.js");
  comparar("PLANTILLAS_L2", "plantillas27.js");
  comparar("PLANTILLA_BARCA_ATLETIC", "plantillas27.js");
  comparar("PLANTILLAS_R1", "plantillas_r1r2.js");
  comparar("PLANTILLAS_R2", "plantillas_r1r2.js");

  // totales de sanity: 172 clubes, 891 plantillas R1R2 (cifras de FASE 0)
  const totalClubes = es.LA_LIGA.length + es.SEGUNDA_DIV.length +
    es.PRIMERA_RFEF_G1.length + es.PRIMERA_RFEF_G2.length +
    es.SEGUNDA_RFEF_G1.length + es.SEGUNDA_RFEF_G2.length + es.SEGUNDA_RFEF_G3.length +
    es.SEGUNDA_RFEF_G4.length + es.SEGUNDA_RFEF_G5.length;
  check(totalClubes === 172, "total clubes = 172", `${totalClubes}`);
  const totalPlantillas = Object.keys(es.PLANTILLAS_L1).length + Object.keys(es.PLANTILLAS_L2).length +
    Object.keys(es.PLANTILLAS_R1).length + Object.keys(es.PLANTILLAS_R2).length;
  check(totalPlantillas === 155, "total plantillas = 155 (20+22+38+75)", `${totalPlantillas}`);

  console.log(fallos === 0 ? "\n✅ FASE 2: paridad módulo↔monolítico de TODOS los datos OK" : `\n✗ ${fallos} fallos`);
  process.exit(fallos === 0 ? 0 : 1);
}
main().catch(e => { console.error("ERROR:", e.message); process.exit(1); });
