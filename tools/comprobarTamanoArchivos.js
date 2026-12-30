#!/usr/bin/env node
// FASE 0 (auditor, punto 10): comprueba que ningún fichero de código supera
// 10 KB. Uso: node tools/comprobarTamanoArchivos.js [raíz]
// Sale con código 1 si hay infracciones (apto para CI).
// v15: cabecera de documentación
// Comprueba que ningún .js/.html supere 10 KB (límite del auditor); exit 1 si hay infracciones.
const fs = require("fs"), path = require("path");
const raiz = path.resolve(process.argv[2] || path.join(__dirname, ".."));
const LIMITE = 10 * 1024;
const EXCLUIR = new Set(["node_modules", ".git"]);  // docs/ y src/ (partes regeneradas) se auditan aparte
let mal = 0, total = 0;
(function recorrer(dir) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (e.name.startsWith(".") || EXCLUIR.has(e.name)) continue;
    const p = path.join(dir, e.name);
    if (e.isDirectory()) { recorrer(p); continue; }
    if (!/\.(js|html)$/.test(e.name)) continue;
    total++;
    const s = fs.statSync(p).size;
    if (s > LIMITE) { mal++; console.log(`✗ ${(s / 1024).toFixed(1)} KB  ${path.relative(raiz, p)}`); }
  }
})(raiz);
if (mal) console.log("✗ %d de %d ficheros superan 10 KB", mal, total);
else console.log("✅ %d ficheros de código, todos ≤10 KB", total);
process.exit(mal ? 1 : 0);
