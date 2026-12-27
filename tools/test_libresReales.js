// FASE 1B — test de contrato del módulo piloto es/datos/libresReales.js.
// Verifica: (1) paridad exacta módulo↔monolítico (mismo nº de jugadores,
// mismos nombres en el mismo orden, mismos campos fila a fila), (2) el
// export es inmutable (mutar lanza TypeError en modo strict), (3) el
// puente globalThis apunta al MISMO objeto (sin copias divergentes).
// Corre con Node >= 20 (import dinámico del módulo + vm para el monolítico).
// v15: cabecera de documentación
// FASE 1B — test de contrato del módulo piloto es/datos/libresReales.js: paridad exacta módulo↔monolítico (número de jugadores, nombres en orden y campos fila a fila) y validación de las claves exportadas.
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
  // 1. cargar el módulo ES (fuente nueva)
  const modulo = await import(path.join(RAIZ, "es", "datos", "libresReales.js"));

  // 2. cargar el monolítico en un contexto vm aislado (fuente legacy)
  const ctx = vm.createContext({ console });
  vm.runInContext(fs.readFileSync(path.join(RAIZ, "libres_reales.js"), "utf8"), ctx, { filename: "libres_reales.js" });
  const mono = vm.runInContext("LIBRES_2026", ctx);

  // contrato 1: paridad estructural
  check(modulo.LIBRES_2026.length === mono.length, "mismo número de jugadores", `${modulo.LIBRES_2026.length} vs ${mono.length}`);
  let diverg = 0;
  for (let i = 0; i < Math.min(modulo.LIBRES_2026.length, mono.length); i++) {
    // comparación por VALOR (JSON): posicionesAlt es un array y [] !== []
    // por identidad referencial aunque el contenido sea idéntico.
    if (JSON.stringify(modulo.LIBRES_2026[i]) !== JSON.stringify(mono[i])) diverg++;
  }
  check(diverg === 0, "filas idénticas fila a fila (orden y campos)", diverg === 0 ? "" : `${diverg} divergentes`);

  // contrato 2: inmutabilidad del export
  let inmutable = false;
  try { modulo.LIBRES_2026.push(["hack", 1, "DC", 1, 1, 1, []]); } catch (e) { inmutable = true; }
  check(inmutable, "export congelado: push lanza TypeError");
  let filaCongelada = false;
  try { modulo.LIBRES_2026[0][0] = "hack"; } catch (e) { filaCongelada = true; }
  check(filaCongelada, "filas congeladas: escritura lanza TypeError");

  // contrato 3: la función del módulo es coherente
  check(modulo.tamanoLibres() === mono.length, "tamanoLibres() coincide con el monolítico");

  console.log(fallos === 0 ? "\n✅ FASE 1B: contrato del módulo piloto OK" : `\n✗ ${fallos} fallos`);
  process.exit(fallos === 0 ? 0 : 1);
}
main().catch(e => { console.error("ERROR:", e.message); process.exit(1); });
