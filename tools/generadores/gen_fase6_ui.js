#!/usr/bin/env node
// FASE 6 — Genera es/app/expuestos.js (puente globalThis de los handlers
// onclick inline) desde la lista REAL de window.* de ui.js (grep exhaustivo,
// 46 handlers). Cada handler se importa de es/interfaz/index.js y se publica
// en globalThis: único sitio autorizado de escritura al global (diseño 1C.1).
// v15: cabecera de documentación
// FASE 6: genera es/app/expuestos.js, el puente globalThis de los handlers onclick, detectando la lista real de window.* de ui.js; corre desde tools/generadores/.
"use strict";
const fs = require("fs");
const path = require("path");
const { execSync } = require("child_process");

const RAIZ = path.join(__dirname, "..", "..");

// lista real: asignaciones window.X = al inicio de línea en ui.js
const src = fs.readFileSync(path.join(RAIZ, "ui.js"), "utf8");
const handlers = [...new Set([...src.matchAll(/^window\.([A-Za-z_$][\w$]*)\s*=/gm)].map(m => m[1]))].sort();
console.log(`handlers window.* detectados: ${handlers.length}`);

// ¿todos están exportados por el índice de interfaz?
const indice = fs.readFileSync(path.join(RAIZ, "es", "interfaz", "index.js"), "utf8");
const partes = fs.readdirSync(path.join(RAIZ, "es", "interfaz")).filter(f => f.endsWith(".js") && f !== "index.js");
let exportados = new Set();
for (const p of partes) {
  const t = fs.readFileSync(path.join(RAIZ, "es", "interfaz", p), "utf8");
  const m = t.match(/export \{ ([^}]+) \};/);
  if (m) m[1].split(",").map(s => s.trim()).forEach(s => exportados.add(s));
}
const faltan = handlers.filter(h => !exportados.has(h));
if (faltan.length) {
  console.error("✗ handlers sin export en interfaz/:", faltan.join(", "));
  process.exit(1);
}

// algunos handlers son ARROW asignados (window.x = (jid) => ...) y no tienen
// declaración function: para esos, el módulo de interfaz exporta la arrow
// como const. Verificar que la exportación exista es lo de arriba.
const modulo = `// FASE 6 — puente globalThis de los handlers onclick inline (diseño 1C.1).
// Generado por tools/generadores/gen_fase6_ui.js desde la lista REAL de window.* de
// ui.js (${handlers.length} handlers). ÚNICO sitio autorizado de escritura al
// global (condición A del auditor: el módulo ES es la fuente; el global es
// referencia para los onclick="..." de los template strings de la UI).
"use strict";

import {
  ${handlers.join(",\n  ")}
} from "../interfaz/index.js";

${handlers.map(h => `globalThis.${h} = ${h};`).join("\n")}

export const EXPUESTOS = Object.freeze([${handlers.map(h => JSON.stringify(h)).join(", ")}]);

// P8-006: API de persistencia y utilidades de arranque en el puente (el
// juego real las tiene como globales por concatenación; el mundo modular
// las publica aquí — único sitio autorizado de escritura al global).
import { guardarPartida, cargarPartida, cargarPartidaIDB, aplicarDatosPartida } from "../interfaz/index.js";
// funciones de render/navegación (necesarias para interacción y verificación):
import { pintarTodo, pintarMenu, clubUsuario, UI } from "../interfaz/index.js";
globalThis.pintarTodo = pintarTodo;
globalThis.pintarMenu = pintarMenu;
globalThis.clubUsuario = clubUsuario;
globalThis.UI = UI;   // P8-004: estado de UI accesible para verificación y consola
globalThis.guardarPartida = guardarPartida;
globalThis.cargarPartida = cargarPartida;
globalThis.cargarPartidaIDB = cargarPartidaIDB;
globalThis.aplicarDatosPartida = aplicarDatosPartida;
`;
fs.writeFileSync(path.join(RAIZ, "es", "app", "expuestos.js"), modulo, "utf8");
const bytes = Buffer.byteLength(modulo, "utf8");
console.log(`OK es/app/expuestos.js · ${handlers.length} handlers · ${bytes} B`);
if (bytes > 10240) { console.error("✗ supera 10 KiB"); process.exit(1); }
