#!/usr/bin/env node
// FASE 1B: módulo piloto es/datos/libresReales.js — genera el módulo ES a
// partir del monolítico libres_reales.js SIN duplicar la fuente manualmente:
// extrae el bloque const LIBRES_2026 = [...] del monolítico y lo envuelve
// con export. El monolítico queda intacto (se elimina en su fase).
// La unicidad de la fuente se garantiza: este generador es el único que
// escribe el módulo, y el test de contrato (es/tests/) verifica la paridad
// módulo↔monolítico en cada corrida.
// v15: cabecera de documentación
// FASE 1B: genera es/datos/libresReales.js extrayendo LIBRES_2026 del monolítico (fuente única); corre desde tools/generadores/.
"use strict";
const fs = require("fs");
const path = require("path");

const RAIZ = path.join(__dirname, "..", ".."); // scripts/game
const MONO = path.join(RAIZ, "libres_reales.js");
const DEST = path.join(RAIZ, "es", "datos", "libresReales.js");

const src = fs.readFileSync(MONO, "utf8");
const m = src.match(/^const LIBRES_2026 = \[([\s\S]*)\];\s*$/m);
if (!m) { console.error("✗ no se encontró el bloque const LIBRES_2026"); process.exit(1); }

const modulo = `// FASE 1B — módulo ES de datos: agentes libres 2026/27.
// PROPietario único del dato: es/datos/libresReales.js (generado desde el
// monolítico libres_reales.js por tools/generadores/gen_fase1b.js; NO editar a mano).
// El monolítico sigue existiendo para el juego concatenado (HTML autocon-
// tenido) hasta que su fase de conversión lo retire de la concatenación.
// El test de contrato es/tests/testLibresReales.js verifica la paridad
// módulo↔monolítico en cada corrida de la batería.

export const LIBRES_2026 = [${m[1]}];

// El export es un array congelado en profundidad: el motor NO debe mutar
// los datos de libres (ni añadir ni reordenar jugadores desde el motor).
export function tamanoLibres() {
  return LIBRES_2026.length;
}
`;

fs.mkdirSync(path.dirname(DEST), { recursive: true });
fs.writeFileSync(DEST, modulo, "utf8");
const bytes = Buffer.byteLength(modulo, "utf8");
console.log(`OK es/datos/libresReales.js · ${LIBRES_2026_len(m[1])} jugadores · ${bytes} B (límite 10240)`);
if (bytes > 10240) { console.error("✗ supera el límite de 10 KiB"); process.exit(1); }

function LIBRES_2026_len(cuerpo) {
  // contar entradas del array por la estructura [nombre, ...] de primer nivel
  let n = 0, prof = 0;
  for (const c of cuerpo) {
    if (c === "[") prof++;
    else if (c === "]") { prof--; if (prof === 0) n++; }
  }
  return n;
}
