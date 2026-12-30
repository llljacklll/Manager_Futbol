#!/usr/bin/env node
// Regenera src/ (excepto datos) desde los monolíticos de la raíz: cortes en
// frontera de LÍNEA con fragmentos ≤10.240 B, exactamente la técnica de
// tools/fragmentar_datos.js. Sustituye al modularizar.py original (pasada 9,
// v3.2), que ya no está en el repo: desde la "Carga inicial" nadie
// regeneraba src/ui|liga|motor|sim|extras y los fragmentos se desincronizaron
// de los monolitos (p. ej. el editor táctico nuevo de ui.js nunca llegó
// entero a src/ui, y ui.07.js superó el límite de 10 KB).
// Contrato: concat(fragmentos en orden MANIFEST) == monolito, byte a byte.
//   ui.js          → src/ui/ui.NN.js
//   engine.js      → src/sim/engine.NN.js
//   engine2.js     → src/liga/engine2.NN.js
//   motor_partido.js → src/motor/motor_partido.NN.js
//   tactica.js     → src/core/tactica.NN.js
//   desarrollo.js  → src/extras/desarrollo.NN.js
//   vestuario_mundo.js → src/extras/vestuario_mundo.NN.js
//   negociacion.js → src/extras/negociacion.NN.js
//   prensa.js      → src/extras/prensa.NN.js
//   rumores.js     → src/extras/rumores.NN.js
// Uso: node tools/fragmentar_codigo.js [--solo ui]   (por defecto: todo)
// El paso "tamaños monolíticos src/ (≤10 KB)" de tools/ci.sh y el
// tools/comprobarTamanoArchivos.js validan el resultado.
"use strict";
const fs = require("fs"), path = require("path");
const RAIZ = path.join(__dirname, ".."), LIM = 10240;

const MONOLITOS = {
  "ui":              [["ui/ui",               "ui.js"]],
  "sim":             [["sim/engine",           "engine.js"]],
  "liga":            [["liga/engine2",         "engine2.js"]],
  "motor":           [["motor/motor_partido",  "motor_partido.js"]],
  "core":            [["core/tactica",         "tactica.js"]],
  "extras":          [
    ["extras/desarrollo",      "desarrollo.js"],
    ["extras/vestuario_mundo", "vestuario_mundo.js"],
    ["extras/negociacion",     "negociacion.js"],
    ["extras/prensa",          "prensa.js"],
    ["extras/rumores",         "rumores.js"],
  ],
};

function dividir(fichero, destBase) {
  const [destDir, base] = destBase.split("/");
  const texto = fs.readFileSync(path.join(RAIZ, fichero), "utf8");
  const bytes = Buffer.byteLength(texto, "utf8");
  const lineas = texto.split("\n").map((l, i, a) => i < a.length - 1 ? l + "\n" : l);
  const trozos = []; let act = "";
  for (const l of lineas) {
    if (Buffer.byteLength(act + l, "utf8") > LIM && act) { trozos.push(act); act = ""; }
    if (Buffer.byteLength(l, "utf8") > LIM) throw new Error(fichero + ": una línea supera " + LIM + " B");
    act += l;
  }
  if (act) trozos.push(act);
  if (trozos.join("") !== texto) throw new Error("no cuadra la concatenación de " + fichero);
  const dest = path.join(RAIZ, "src", destDir);
  fs.mkdirSync(dest, { recursive: true });
  // borrar fragmentos antiguos de esa base (evita restos con numeración vieja)
  for (const f of fs.readdirSync(dest)) {
    if (f.startsWith(base + ".") && f.endsWith(".js")) fs.unlinkSync(path.join(dest, f));
  }
  const nombres = trozos.map((t, i) => {
    const n = base + "." + String(i).padStart(2, "0") + ".js";
    fs.writeFileSync(path.join(dest, n), t, "utf8");
    return destDir + "/" + n;
  });
  const maxB = Math.max(...trozos.map(t => Buffer.byteLength(t, "utf8")));
  console.log("  " + fichero + " (" + bytes + " B) → " + nombres.length + " frag · máx " + maxB + " B ✓");
  return nombres;
}

const solo = process.argv.includes("--solo") ? process.argv[process.argv.indexOf("--solo") + 1] : null;
const man = JSON.parse(fs.readFileSync(path.join(RAIZ, "src", "MANIFEST.json"), "utf8"));
console.log("fragmentar_codigo: regenerando src/ desde los monolitos" + (solo ? " (solo " + solo + ")" : ""));
for (const seccion of Object.keys(MONOLITOS)) {
  if (solo && seccion !== solo) continue;
  let lista = [];
  for (const [destBase, monolito] of MONOLITOS[seccion]) {
    if (!fs.existsSync(path.join(RAIZ, monolito))) {
      console.log("  (sin " + monolito + " en la raíz: se conserva lo que haya en src/" + seccion + ")");
      continue;
    }
    lista = lista.concat(dividir(monolito, destBase));
  }
  // core: fragmentar_datos.js gestiona data_real.NN y extras_fila.NN; aquí solo tactica.NN
  if (seccion === "core") {
    lista = man.core.filter(f => !f.startsWith("core/tactica.")).concat(lista);
  }
  man[seccion] = lista;
}
fs.writeFileSync(path.join(RAIZ, "src", "MANIFEST.json"), JSON.stringify(man, null, 1) + "\n", "utf8");
console.log("OK: MANIFEST.json actualizado. Valida con: node tools/comprobarTamanoArchivos.js src");
