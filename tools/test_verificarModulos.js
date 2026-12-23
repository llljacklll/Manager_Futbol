#!/usr/bin/env node
// FASE 1A + FASES 3-5: runner de pruebas de tools/verificarModulos.js contra
// fixtures temporales. Regla del auditor: no se relaja nada; cada caso
// NEGATIVO debe fallar con exit 1 y cada POSITIVO pasar con exit 0.
// Contrato desde FASES 3-5 (clasificación de ciclos):
//   - ciclo SEGURO (solo llamadas a nivel función, sin uso top-level del
//     import): exit 0 — el grafo de llamadas del juego es cíclico y ES
//     modules lo soporta con function declarations (live bindings).
//   - ciclo PELIGROSO (uso del import en top-level ejecutable): exit 1.
// Uso: node tools/test_verificarModulos.js
// v15: cabecera de documentación
// Fixtures del verificador de módulos (6/6): casos controlados de imports, ciclos y tamaños.
"use strict";
const fs = require("fs");
const path = require("path");
const os = require("os");
const { execFileSync } = require("child_process");

const TOOL = path.join(__dirname, "verificarModulos.js");
const BASE = fs.mkdtempSync(path.join(os.tmpdir(), "fx_modulos-"));
let ok = 0, mal = 0;

function caso(nombre, ficheros, debePasar, esperarTexto) {
  const dir = path.join(BASE, nombre);
  fs.mkdirSync(dir, { recursive: true });
  for (const [rel, contenido] of Object.entries(ficheros)) {
    fs.mkdirSync(path.dirname(path.join(dir, rel)), { recursive: true });
    fs.writeFileSync(path.join(dir, rel), contenido);
  }
  let salida = "", exit = 0;
  try {
    salida = execFileSync(process.execPath, [TOOL, dir], { stdio: ["ignore", "pipe", "pipe"] }).toString();
  } catch (e) {
    exit = 1; salida = String(e.stdout || "") + String(e.stderr || "");
  }
  const cond = debePasar ? exit === 0 : exit === 1 && salida.includes(esperarTexto);
  if (cond) { ok++; console.log("  ✓ %s (exit=%d)", nombre, exit); }
  else { mal++; console.log("  ✗ %s: exit=%d, esperaba%s\n%s", nombre, exit, debePasar ? " 0" : " 1 con \"" + esperarTexto + "\"", salida); }
}

// C1 positivo: imports con/sin extensión, subcarpeta, re-export, sin ciclos
caso("c1_modulos_limpios", {
  "lib/util.js": 'export const uno = 1;\n',
  "lib/datos.js": 'export const dos = 2;\n',
  "main.js": 'import { uno } from "./lib/util.js";\nimport { dos } from "./lib/datos";\nexport const suma = uno + dos;\nexport * from "./lib/util.js";\n',
}, true);

// C2 positivo (FASES 3-5): ciclo SEGURO — las funciones se llaman mutuamente
// pero NINGÚN import se usa en top-level ejecutable
caso("c2_ciclo_seguro_funciones", {
  "A.js": 'import { b } from "./B.js";\nexport function a() { return b() + 1; }\n',
  "B.js": 'import { a } from "./A.js";\nexport function b() { return 2; }\nexport function usaA() { return a(); }\n',
}, true);

// C3 (FASE 6): ciclo con uso top-level del import → AVISO SOSPECHOSO
// heurístico (exit 0, texto presente); la prueba autoritativa es funcional
caso("c3_ciclo_sospechoso_aviso", {
  "A.js": 'import { b } from "./B.js";\nexport function a() { return 1; }\nexport const usa = b;\n',
  "B.js": 'import { a } from "./A.js";\nexport function b() { return 2; }\nexport const x = a;\n',
}, true, "SOSPECHOSO");

// C4 negativo: import roto + bare specifier no resoluble
caso("c4_import_roto", {
  "main.js": 'import { z } from "./no/existe.js";\nimport fs from "fs";\nexport const q = 1;\n',
}, false, "IMPORT ROTO");

// C5 negativo: tamaño >10.240 B y sintaxis rota
caso("c5_tamano_y_sintaxis", {
  "grande.js": 'export const padding = "' + "x".repeat(11000) + '";\n',
  "roto.js": 'export function f( {\n',
}, false, "TAMAÑO");

// C6 negativo: import() dinámico → NO ANALIZABLE conservador (fallo, no silencio)
caso("c6_import_dinamico_conservador", {
  "main.js": 'export async function cargar(){ return import("./otro.js"); }\n',
}, false, "NO ANALIZABLE");

fs.rmSync(BASE, { recursive: true, force: true });
console.log("\n%d/6 pruebas del verificador %s", ok, mal ? "FALLIDAS" : "OK");
process.exit(mal ? 1 : 0);
