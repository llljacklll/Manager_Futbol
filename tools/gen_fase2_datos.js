#!/usr/bin/env node
// FASE 2 — Conversión de los 4 ficheros de DATOS PUROS a módulos ES.
//   data_real.js       → es/datos/competiciones.js (LA_LIGA..SEGUNDA_RFEF_G5,
//                        COMPETICIONES, EQUIPOS_POR_COMP)
//   plantillas27.js    → es/datos/plantillasL1L2.js (PLANTILLAS_L1, L2, BARCA)
//   plantillas_r1r2.js → es/datos/plantillasR1.js + es/datos/plantillasR2.js
//   (libres_reales.js ya convertido en 1B como es/datos/libresReales.js)
// El método NO es copiar a mano: se evalúa el monolítico en un vm de Node,
// se extraen los objetos vivos y se serializan con JSON — imposible divergir
// del monolítico porque la fuente ES el monolítico. Los ficheros de datos
// son arrays/objetos literales (sin funciones), por lo que JSON.stringify
// es una serialización exacta.
// Los monolíticos NO se tocan (siguen siendo la fuente del juego real hasta
// la fase de switchover). Test de contrato: tools/test_datosModulares.js.
"use strict";
const fs = require("fs");
const path = require("path");
const vm = require("vm");

const RAIZ = path.join(__dirname, "..");
const DEST = path.join(RAIZ, "es", "datos");
fs.mkdirSync(DEST, { recursive: true });

function cargar(fichero, simbolos) {
  const src = fs.readFileSync(path.join(RAIZ, fichero), "utf8");
  const ctx = vm.createContext({ console, module: undefined });
  vm.runInContext(src, ctx, { filename: fichero });
  const fuera = {};
  for (const s of simbolos) fuera[s] = vm.runInContext(s, ctx);
  return fuera;
}


// v4.3: serialización compacta (una fila de jugador por línea) para que las plantillas
// con nacionalidad/contrato quepan en el límite de 10 KiB por módulo.
function bonito(v, nivel = 0) {
  const plano = JSON.stringify(v);
  if (plano.length <= 170 || typeof v !== "object" || v === null) return plano;
  const pad = " ".repeat(nivel + 1), cierre = " ".repeat(nivel);
  if (Array.isArray(v)) return "[\n" + v.map(x => pad + bonito(x, nivel + 1)).join(",\n") + "\n" + cierre + "]";
  return "{\n" + Object.keys(v).map(k => pad + JSON.stringify(k) + ": " + bonito(v[k], nivel + 1)).join(",\n") + "\n" + cierre + "}";
}

function escribir(nombre, simbolos, descripcion, extra = "") {
  const lineas = [`// FASE 2 — módulo ES de datos: ${descripcion}`,
    "// Generado por tools/gen_fase2_datos.js desde el monolítico (fuente única).",
    "// NO editar a mano: regenerar con la tool. Test de paridad: tools/test_datosModulares.js.",
    ""];
  for (const [nombreSim, valor] of Object.entries(simbolos)) {
    lineas.push(`export const ${nombreSim} = ${bonito(valor)};`);
    lineas.push("");
  }
  if (extra) lineas.push(extra);
  const contenido = lineas.join("\n");
  const bytes = Buffer.byteLength(contenido, "utf8");
  fs.writeFileSync(path.join(DEST, nombre), contenido, "utf8");
  return bytes;
}

// ---------- 1. competiciones (data_real.js) ----------
const comp = cargar("data_real.js", ["LA_LIGA", "SEGUNDA_DIV", "PRIMERA_RFEF_G1", "PRIMERA_RFEF_G2",
  "SEGUNDA_RFEF_G1", "SEGUNDA_RFEF_G2", "SEGUNDA_RFEF_G3", "SEGUNDA_RFEF_G4", "SEGUNDA_RFEF_G5",
  "COMPETICIONES", "EQUIPOS_POR_COMP"]);
// L1+L2 juntas (5.4 KiB); RFEF: un fichero por competición; EQUIPOS_POR_COMP aparte
const b1 = escribir("competiciones.js", {
  LA_LIGA: comp.LA_LIGA, SEGUNDA_DIV: comp.SEGUNDA_DIV, COMPETICIONES: comp.COMPETICIONES,
}, "clubes L1+L2 y competiciones");
const bRfef = [];
const compsRfef = { PRIMERA_RFEF_G1: "1ª RFEF grupo 1", PRIMERA_RFEF_G2: "1ª RFEF grupo 2",
  SEGUNDA_RFEF_G1: "2ª RFEF grupo 1", SEGUNDA_RFEF_G2: "2ª RFEF grupo 2", SEGUNDA_RFEF_G3: "2ª RFEF grupo 3",
  SEGUNDA_RFEF_G4: "2ª RFEF grupo 4", SEGUNDA_RFEF_G5: "2ª RFEF grupo 5" };
for (const [sim, desc] of Object.entries(compsRfef)) {
  bRfef.push(escribir(`${sim}.js`, { [sim]: comp[sim] }, `clubes ${desc} (2026-27)`));
}
// EQUIPOS_POR_COMP = { comp: { grupo: [clubes] } } → un fichero por comp
const bEq = [];
for (const compId of Object.keys(comp.EQUIPOS_POR_COMP)) {
  const id = compId.replace(/[^A-Za-z0-9]+/g, "_");
  bEq.push(escribir(`equipos_${id}.js`, { [compId]: comp.EQUIPOS_POR_COMP[compId] },
    `mapa ${compId} → grupos y clubes`));
}
const b2 = bEq.reduce((a, b) => a + b, 0);

// ---------- 2. plantillas (plantillas27.js) ----------
const pl = cargar("plantillas27.js", ["PLANTILLAS_L1", "PLANTILLAS_L2", "PLANTILLA_BARCA_ATLETIC"]);
// dividir por club (20 L1 + 22 L2) para respetar el límite de 10 KiB
const bL1 = partirClubes(pl.PLANTILLAS_L1, "plantillaL1_", "plantilla 1ª División");
const bL2 = partirClubes(pl.PLANTILLAS_L2, "plantillaL2_", "plantilla 2ª División");
const b3 = escribir("plantillaBarcaAtletic.js", { PLANTILLA_BARCA_ATLETIC: pl.PLANTILLA_BARCA_ATLETIC },
  "plantilla real Barça Atlètic (2026-27, 2ª RFEF)");

// ---------- 3. plantillas RFEF (plantillas_r1r2.js, 97.5 KiB → por club) ----------
const r12 = cargar("plantillas_r1r2.js", ["PLANTILLAS_R1", "PLANTILLAS_R2"]);
// cada objeto es { CLUB: [ [jugador,...] x17 ] } → un fichero por club
// (respetar límite 10 KiB: cada club son 17 jugadores ≈1.5 KiB)
const b4 = partirClubes(r12.PLANTILLAS_R1, "plantillasR1_", "1ª RFEF");
const b5 = partirClubes(r12.PLANTILLAS_R2, "plantillasR2_", "2ª RFEF");

function partirClubes(objeto, prefijo, etiqueta) {
  const bytes = [];
  const clubes = Object.keys(objeto);
  for (const club of clubes) {
    const id = club.replace(/[^A-Za-z0-9]+/g, "_").replace(/^_|_$/g, "");
    // el identificador del export es FIJO (el nombre del club tiene espacios
    // y acentos); el subíndice lo renombra al importar con la clave literal.
    bytes.push(escribir(`${prefijo}${id}.js`, { PLANTILLA: objeto[club] }, `${etiqueta} — ${club}`));
  }
  return bytes;
}

// ---------- 4. índice agregador ----------
const clubesR1 = Object.keys(r12.PLANTILLAS_R1);
const clubesR2 = Object.keys(r12.PLANTILLAS_R2);
const clubesL1 = Object.keys(pl.PLANTILLAS_L1);
const clubesL2 = Object.keys(pl.PLANTILLAS_L2);
const idDe = c => c.replace(/[^A-Za-z0-9]+/g, "_").replace(/^_|_$/g, "");
const reconstruirR1 = `export const PLANTILLAS_R1 = { ${clubesR1.map(c => JSON.stringify(c) + ": " + idDe(c)).join(", ")} };`;
const reconstruirR2 = `export const PLANTILLAS_R2 = { ${clubesR2.map(c => JSON.stringify(c) + ": " + idDe(c)).join(", ")} };`;
const reconstruirL1 = `export const PLANTILLAS_L1 = { ${clubesL1.map(c => JSON.stringify(c) + ": L1_" + idDe(c)).join(", ")} };`;
const reconstruirL2 = `export const PLANTILLAS_L2 = { ${clubesL2.map(c => JSON.stringify(c) + ": L2_" + idDe(c)).join(", ")} };`;
// subíndices por familia (el índice total superaría 10 KiB con 155 reexportaciones)
const subIndiceL1 = `// FASE 2 — subíndice: plantillas 1ª División (un fichero por club).
${clubesL1.map(c => `import { PLANTILLA as L1_${idDe(c)} } from "./plantillaL1_${idDe(c)}.js";`).join("\n")}
${reconstruirL1}
`;
const subIndiceL2 = `// FASE 2 — subíndice: plantillas 2ª División (un fichero por club).
${clubesL2.map(c => `import { PLANTILLA as L2_${idDe(c)} } from "./plantillaL2_${idDe(c)}.js";`).join("\n")}
${reconstruirL2}
`;
const subIndiceR1 = `// FASE 2 — subíndice: plantillas 1ª RFEF (un fichero por club).
${clubesR1.map(c => `import { PLANTILLA as ${idDe(c)} } from "./plantillasR1_${idDe(c)}.js";`).join("\n")}
${reconstruirR1}
`;
const subIndiceR2 = `// FASE 2 — subíndice: plantillas 2ª RFEF (un fichero por club).
${clubesR2.map(c => `import { PLANTILLA as ${idDe(c)} } from "./plantillasR2_${idDe(c)}.js";`).join("\n")}
${reconstruirR2}
`;
fs.writeFileSync(path.join(DEST, "plantillasL1.js"), subIndiceL1, "utf8");
fs.writeFileSync(path.join(DEST, "plantillasL2.js"), subIndiceL2, "utf8");
fs.writeFileSync(path.join(DEST, "plantillasR1.js"), subIndiceR1, "utf8");
fs.writeFileSync(path.join(DEST, "plantillasR2.js"), subIndiceR2, "utf8");
const bSub = ["plantillasL1.js", "plantillasL2.js", "plantillasR1.js", "plantillasR2.js"]
  .map(f => Buffer.byteLength(fs.readFileSync(path.join(DEST, f), "utf8"), "utf8"));
// subíndice EQUIPOS_POR_COMP (agrega los ficheros equipos_*.js)
const compsIds = Object.keys(comp.EQUIPOS_POR_COMP);
const subIndiceEq = `// FASE 2 — subíndice: mapa competición → grupos y clubes (un fichero por competición).
${compsIds.map(cid => `import { ${JSON.stringify(cid)} as EQ_${cid.replace(/[^A-Za-z0-9]+/g, "_")} } from "./equipos_${cid.replace(/[^A-Za-z0-9]+/g, "_")}.js";`).join("\n")}
export const EQUIPOS_POR_COMP = { ${compsIds.map(cid => JSON.stringify(cid) + ": EQ_" + cid.replace(/[^A-Za-z0-9]+/g, "_")).join(", ")} };
`;
fs.writeFileSync(path.join(DEST, "equiposPorComp.js"), subIndiceEq, "utf8");
const bEqIdx = Buffer.byteLength(subIndiceEq, "utf8");
const indiceFinal = `// FASE 2 — índice de datos: reexporta TODOS los módulos de datos de es/datos/.
// Los consumidores importan SOLO desde aquí (patrón barrel). El juego real
// sigue cargando los monolíticos hasta el switchover de su fase.
// Familias grandes divididas en subíndices (límite 10 KiB por fichero).
export { LIBRES_2026, tamanoLibres } from "./libresReales.js";
export { LA_LIGA, SEGUNDA_DIV, COMPETICIONES } from "./competiciones.js";
export { PRIMERA_RFEF_G1 } from "./PRIMERA_RFEF_G1.js";
export { PRIMERA_RFEF_G2 } from "./PRIMERA_RFEF_G2.js";
export { SEGUNDA_RFEF_G1 } from "./SEGUNDA_RFEF_G1.js";
export { SEGUNDA_RFEF_G2 } from "./SEGUNDA_RFEF_G2.js";
export { SEGUNDA_RFEF_G3 } from "./SEGUNDA_RFEF_G3.js";
export { SEGUNDA_RFEF_G4 } from "./SEGUNDA_RFEF_G4.js";
export { SEGUNDA_RFEF_G5 } from "./SEGUNDA_RFEF_G5.js";
export { EQUIPOS_POR_COMP } from "./equiposPorComp.js";
export { PLANTILLA_BARCA_ATLETIC } from "./plantillaBarcaAtletic.js";
export { PLANTILLAS_L1 } from "./plantillasL1.js";
export { PLANTILLAS_L2 } from "./plantillasL2.js";
export { PLANTILLAS_R1 } from "./plantillasR1.js";
export { PLANTILLAS_R2 } from "./plantillasR2.js";
`;
fs.writeFileSync(path.join(DEST, "index.js"), indiceFinal, "utf8");
const b6 = Buffer.byteLength(indiceFinal, "utf8");

console.log(`OK FASE 2 · competiciones ${b1} B · ${bRfef.length} RFEF · ${bEq.length} equipos · barca ${b3} B · ${bL1.length}+${bL2.length}+${b4.length}+${b5.length} clubes · subíndices ${bSub.join("/")} B · equiposIdx ${bEqIdx} B · index ${b6} B`);
const total = [b1, b3, ...bRfef, ...bEq, ...bL1, ...bL2, ...b4, ...b5, ...bSub, bEqIdx, b6];
const malos = total.filter(b => b > 10240);
if (malos.length) {
  console.error(`✗ ${malos.length} módulos superan 10240 B — dividir más`);
  process.exit(1);
}
console.log("todos los módulos ≤ 10240 B ✓");
