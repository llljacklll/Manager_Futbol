#!/usr/bin/env node
// Divide los monolitos de DATOS en fragmentos ≤10.240 B (cortes en frontera de línea) y
// actualiza src/MANIFEST.json (secciones "core" y "datos"). Concatenados == monolito.
//   data_real.js       → src/core/data_real.NN.js
//   plantillas27.js    → src/datos/plantillas27.NN.js
//   plantillas_r1r2.js → src/datos/plantillas_r1r2.NN.js
//   libres_reales.js   → src/datos/libres_reales.NN.js
// Uso: node tools/fragmentar_datos.js
"use strict";
const fs = require("fs"), path = require("path");
const RAIZ = path.join(__dirname, ".."), LIM = 10240;
function dividir(fichero, destDir, base) {
  const texto = fs.readFileSync(path.join(RAIZ, fichero), "utf8");
  const lineas = texto.split("\n").map((l, i, a) => i < a.length - 1 ? l + "\n" : l);
  const trozos = []; let act = "";
  for (const l of lineas) {
    if (Buffer.byteLength(act + l, "utf8") > LIM && act) { trozos.push(act); act = ""; }
    if (Buffer.byteLength(l, "utf8") > LIM) throw new Error(`${fichero}: una línea supera ${LIM} B`);
    act += l;
  }
  if (act) trozos.push(act);
  fs.mkdirSync(path.join(RAIZ, "src", destDir), { recursive: true });
  // borrar fragmentos antiguos de esa base
  for (const f of fs.readdirSync(path.join(RAIZ, "src", destDir))) if (f.startsWith(base + ".") && f.endsWith(".js")) fs.unlinkSync(path.join(RAIZ, "src", destDir, f));
  const nombres = trozos.map((t, i) => {
    const n = `${base}.${String(i).padStart(2, "0")}.js`;
    fs.writeFileSync(path.join(RAIZ, "src", destDir, n), t, "utf8");
    return `${destDir}/${n}`;
  });
  if (trozos.join("") !== texto) throw new Error("no cuadra la concatenación de " + fichero);
  return nombres;
}
const man = JSON.parse(fs.readFileSync(path.join(RAIZ, "src", "MANIFEST.json"), "utf8"));
const core = man.core.filter(f => !f.startsWith("core/data_real."));
const dataReal = dividir("data_real.js", "core", "data_real");
man.core = [...core, ...dataReal];
man.datos = [
  ...dividir("plantillas27.js", "datos", "plantillas27"),
  ...dividir("plantillas_r1r2.js", "datos", "plantillas_r1r2"),
  ...dividir("libres_reales.js", "datos", "libres_reales"),
];
fs.writeFileSync(path.join(RAIZ, "src", "MANIFEST.json"), JSON.stringify(man, null, 1) + "\n", "utf8");
console.log(`OK: data_real ${dataReal.length} · datos ${man.datos.length} fragmentos (todos ≤ ${LIM} B)`);
