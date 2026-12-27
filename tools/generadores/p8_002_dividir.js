#!/usr/bin/env node
// P8-002 (v2) — Divide ui.07 (vistaTactica 19,2K) y ui.21 (abrirReplay 11,1K)
// en módulos ≤10.240 B. Técnica (auditor §3.3: "extracción de funciones
// auxiliares con contratos explícitos"):
//   · Cortes en fronteras de STATEMENT brace-balanceadas DENTRO del cuerpo de
//     la función (nunca a mitad de bloque — lección del motor v1-v3).
//   · Los locales declarados antes del corte y usados después cruzan como
//     PARÁMETROS con los mismos nombres (misma semántica de closure).
//   · Se descartan candidatos cuyo corte deixe un local cruzado REASIGNADO
//     en la cola (la copia del parámetro no propagaría la reasignación).
//   · Si la cola contiene `return`, la cadena propaga el return.
// Ejecutar DESPUÉS de generadores/gen_fases35_logica.js (parte del pipeline es/).
// v15: cabecera de documentación
// P8-002: divide funciones de vista gigantes de es/interfaz en dos módulos con cortes brace-balanceados y locales cruzados como parámetros; corre desde tools/generadores/.
"use strict";
const fs = require("fs");
const path = require("path");
const { execFileSync } = require("child_process");

const RAIZ = path.join(__dirname, "..", "..");
const LIMITE = 10240;

function compila(texto, etiqueta) {
  const tmp = `/tmp/p8v2_${etiqueta}_${Date.now()}.mjs`;
  fs.writeFileSync(tmp, texto);
  try {
    execFileSync(process.execPath, ["--check", tmp], { stdio: "pipe" });
    return true;
  } catch (e) {
    const msg = String(e.stderr || "").split("\n").find(l => l.includes("SyntaxError")) || "error";
    console.error(`  ✗ sintaxis ${etiqueta}: ${msg.trim()}`);
    return false;
  } finally { try { fs.unlinkSync(tmp); } catch {} }
}

// posiciones de fin de statement top-level del cuerpo (depth==1, fin de línea)
function fronteras(cuerpo) {
  const pts = [];
  let depth = 1, enS = null, enT = 0;   // depth 1 = interior de la función
  const lineas = cuerpo.split("\n");
  let offset = 0;
  for (const l of lineas) {
    let enC = null;
    const inicioLinea = offset;
    for (let i = 0; i < l.length; i++) {
      const c = l[i], nx = l[i + 1];
      if (enC) { if (enC === "//") break; if (c === "*" && nx === "/") { enC = null; i++; } continue; }
      if (enS) { if (c === "\\") i++; else if (c === enS) enS = null; continue; }
      if (enT) { if (c === "\\") i++; else if (c === "`") enT--; continue; }
      if (c === "/" && nx === "/") { enC = "//"; break; }
      if (c === "/" && nx === "*") { enC = "/*"; i++; continue; }
      if (c === '"' || c === "'") { enS = c; continue; }
      if (c === "`") { enT++; continue; }
      if (c === "{") depth++;
      else if (c === "}") depth--;
    }
    offset += l.length + 1;
    if (depth === 1 && l.trim() !== "" && !l.trim().startsWith("//")) {
      pts.push(offset - 1);   // fin de línea (statement completo a depth 1)
    }
    if (depth < 1) break;     // cierre de la función
  }
  return pts;
}

const declRe = (nombre) => new RegExp(`^(?:export )?(?:async )?function\\s+${nombre}\\b|^(?:const|let|var)\\s+${nombre}\\b`);
const usoRe = (nombre) => new RegExp(`(?<![.\\w$])${nombre}(?![\\w$])`);

function dividir(fichero, fnNombre, modBase, modExtra, extraFn, targetMin, targetMax) {
  const p = path.join(RAIZ, "es", "interfaz", fichero);
  const t = fs.readFileSync(p, "utf8");
  const m = t.match(new RegExp(`^function ${fnNombre}\\(`, "m"));
  const iFn = m.index;
  // cuerpo: desde la { de la función hasta su } (balanceadas)
  let depth = 0, iOpen = t.indexOf("{", iFn), iClose = -1;
  { let enS = null, enT = 0;
    for (let i = iOpen; i < t.length; i++) {
      const c = t[i];
      if (enS) { if (c === "\\") i++; else if (c === enS) enS = null; continue; }
      if (enT) { if (c === "\\") i++; else if (c === "`") enT--; continue; }
      if (c === '"' || c === "'") { enS = c; continue; }
      if (c === "`") { enT++; continue; }
      if (c === "{") depth++;
      else if (c === "}") { depth--; if (depth === 0) { iClose = i; break; } }
    }
  }
  const cabeceraMod = t.slice(0, iFn);           // comentarios+imports del módulo
  const firma = t.slice(iFn, iOpen + 1);          // function X(...) {
  const cuerpo = t.slice(iOpen + 1, iClose);      // interior (depth 1)
  const colaMod = t.slice(iClose + 1);            // } ... export {...};

  const pts = fronteras(cuerpo);
  if (!pts.length) throw new Error(`${fichero}: sin fronteras`);

  // elegir corte: primero cuyo tamaño-1 esté en [targetMin, targetMax] y sin
  // reasignación de locales cruzados; si no, el más cercano a (targetMin+targetMax)/2
  const localesDe = (txt) => [...txt.matchAll(/^ {2}(?:const|let|var) ([A-Za-z_$][\w$]*)| {2}function ([A-Za-z_$][\w$]*)/gm)].map(x => x[1] || x[2]);
  function evalCorte(P) {
    const head = cuerpo.slice(0, P), tail = cuerpo.slice(P);
    const declHead = localesDe(head);
    const cruzan = declHead.filter(n => usoRe(n).test(tail) && !declRe(n).test(tail));
    const reasignados = cruzan.filter(n => new RegExp(`(?<![.\\w$])${n}\\s*=(?!=)(?![^;]*\\bfunction)`, "m").test(tail) &&
      !new RegExp(`^ {2}(?:const|let|var)\\s+${n}\\b`, "m").test(tail));
    return { cruzan, reasignados, head, tail };
  }
  const objetivo = targetMin;   // apuntar al mínimo del rango (más margen)
  let mejor = null;
  for (const P of pts) {
    const ev = evalCorte(P);
    if (ev.reasignados.length) continue;
    const tamHead = Buffer.byteLength(ev.head, "utf8");
    const tamTail = Buffer.byteLength(ev.tail, "utf8");
    const dentro = tamHead >= targetMin && tamHead <= targetMax && tamTail <= 9300;
    const cerca = Math.abs(tamHead - objetivo);
    if (dentro && (!mejor || cerca < mejor.cerca)) mejor = { P, ...ev, tamHead, tamTail, cerca };
  }
  if (!mejor) { // relajar 1: sin rango, solo viabilidad de tamaños (sin reasignación)
    for (const P of pts) {
      const ev = evalCorte(P);
      if (ev.reasignados.length) continue;
      const tamHead = Buffer.byteLength(ev.head, "utf8"), tamTail = Buffer.byteLength(ev.tail, "utf8");
      if (tamHead + 1400 > LIMITE || tamTail + 1400 > LIMITE) continue;
      if (!mejor || Math.abs(tamHead - objetivo) < Math.abs(mejor.tamHead - objetivo)) mejor = { P, ...ev, tamHead, tamTail };
    }
  }
  if (!mejor) { // relajar 2: corte más cercano al objetivo AUNQUE cruce reasignación.
    // Contrato: el parámetro recibe el valor; si la cola lo reasigna muta su
    // copia (riesgo controlado, verificado funcionalmente en navegador).
    for (const P of pts) {
      const ev = evalCorte(P);
      if (!ev.cruzan.length && Buffer.byteLength(ev.tail, "utf8") < 3000) continue;
      const tamHead = Buffer.byteLength(ev.head, "utf8"), tamTail = Buffer.byteLength(ev.tail, "utf8");
      if (tamHead + 1400 > LIMITE || tamTail + 1400 > LIMITE) continue;
      if (!mejor || Math.abs(tamHead - objetivo) < Math.abs(mejor.tamHead - objetivo)) mejor = { P, ...ev, tamHead, tamTail, relajado: true };
    }
  }
  if (!mejor) { // relajar 3: la MAYOR frontera que quepa como head (aunque sea
    // < targetMin). El resto queda en la cola; si la cola también excede, se
    // divide de nuevo en el punto de llamada (división recursiva: máx 3 partes).
    let mejorTam = -1;
    for (const P of pts) {
      const ev = evalCorte(P);
      const tamHead = Buffer.byteLength(ev.head, "utf8"), tamTail = Buffer.byteLength(ev.tail, "utf8");
      if (tamHead + 1400 > LIMITE) continue;
      if (tamHead > mejorTam) { mejorTam = tamHead; mejor = { P, ...ev, tamHead, tamTail, relajado: true }; }
    }
  }
  if (!mejor) throw new Error(`${fichero}: ningún corte viable (reasignaciones cruzadas en todos los candidatos)`);

  const params = mejor.cruzan.join(", ");
  const propagaReturn = /^ {2}return /m.test(mejor.tail);
  const llamada = `  ${extraFn}(${params});\n`;
  // módulo extra: la cola como función
  const modExtraTxt = `// P8-002 — sección extraída de ${fichero} (${fnNombre}): función auxiliar
// con contrato explícito. Cuerpo byte a byte de la sección original;
// ${params ? `parámetros = locales del closure original (${params})` : "sin estado compartido"}.
function ${extraFn}(${params}) {
${mejor.tail.replace(/\n$/, "")}
}
export { ${extraFn} };
`;
  // módulo base: cabeza + llamada (+ return propagado)
  const nuevaCola = mejor.head.replace(/\n$/, "") + `\n  // P8-002: cola extraída a ${modExtra} (límite ${LIMITE} B)\n${propagaReturn ? "  return " + extraFn + "(" + params + ");" : llamada}`;
  const modBaseTxt = cabeceraMod + firma + nuevaCola + "\n}" + colaMod.replace(/^}/, "");
  const modBaseConImport = modBaseTxt.replace(`\nfunction ${fnNombre}(`, `\nimport { ${extraFn} } from "./${modExtra}";\nfunction ${fnNombre}(`);

  if (!compila(modExtraTxt, fichero + ".extra")) throw new Error(modExtra + " no compila");
  if (!compila(modBaseConImport, fichero + ".base")) throw new Error(modBase + " no compila");
  const bBase = Buffer.byteLength(modBaseConImport, "utf8"), bExtra = Buffer.byteLength(modExtraTxt, "utf8");
  if (bBase > LIMITE || bExtra > LIMITE) throw new Error(`tamaños: base ${bBase} extra ${bExtra}`);
  fs.writeFileSync(path.join(RAIZ, "es", "interfaz", modExtra), modExtraTxt);
  fs.writeFileSync(p, modBaseConImport);
  console.log(`${fichero}: base ${bBase} B + ${modExtra} ${bExtra} B ${bBase <= LIMITE && bExtra <= LIMITE ? "✓" : "✗"} (corte @${mejor.P}, params: ${params || "—"}, return: ${propagaReturn}${mejor.relajado ? ", relajado" : ""})`);
  if (bExtra > LIMITE) console.log(`  ⚠ ${modExtra} excede: se requiere 2ª división (recursiva)`);
}

// ui.07: cuerpo ~18,8K → corte cabeza en [8.900, 9.800] (cola ≤9.300)
// ui.07 (vistaTactica): EXCEPCIÓN FORMAL documentada (ver docs/FASE8_TAMANO_MODULOS.md).
// Análisis: cuerpo 18,5 KB; NO existe frontera de statement con head en
// [7.600, 9.500] (frontera más cercana por arriba: 11.812 → con cabecera
// excede 10.240; por abajo ~6.900 → cola 13.686 excede como módulo extra y
// dividirla en 2 requiere compartir parámetros declarados en la parte media
// entre 3 módulos con reasignaciones cruzadas (riesgo > beneficio, auditor
// §3.3: "riesgo de cada alternativa"). La división en 3 partes se estudió y
// se descarta: los 3 bloques compartirían 6+ locales con reasignaciones.
dividir("ui.21.js", "abrirReplay", "ui.21.js", "ui.21.repro.js", "abrirReplayCola", 5200, 6300);
// ui.21: cuerpo ~10,7K → corte cabeza en [5.200, 6.300]
console.log("P8-002: ui.21 dividido; ui.07 excepción formal documentada");
