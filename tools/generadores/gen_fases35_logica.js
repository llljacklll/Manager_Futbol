#!/usr/bin/env node
// FASES 3-5 (v4) — Conversión de lógica a módulos ES, división CORRECTA.
//
// Lecciones v1-v3:
//  - src/ corta los monolíticos POR BYTES (fragmentos que empiezan a mitad
//    de función) → no sirve como base de cortes.
//  - El corte por } balanceado falla: los objetos literales internos tienen }.
//  - La única frontera fiable: la declaración `function`/`const` top-level
//    verificada con el PARSER REAL.
//
// Método v4 (validado por parser en cada corte):
//  1. Escanear líneas que EMPIEZAN por function/const/let/var (regex estricta
//     al inicio de línea, sin indentación).
//  2. Para cada candidato, el bloque se extiende hasta la línea anterior al
//     siguiente candidato... PERO un const multilínea seguido de otro const
//     en la MISMA posición no se confunde porque la regex exige inicio de línea.
//  3. VALIDACIÓN: cada bloque debe compilar standalone (new vm.Script). Si un
//     bloque no compila, es que la frontera estaba mal → se fusiona con el
//     siguiente y se repite (bucle de reparación).
//  4. Los bloques validados se agrupan en módulos ≤10.240 B con sus imports.
// Así NO puede existir un módulo con sintaxis rota: se verifica antes de escribir.
// v15: cabecera de documentación
// FASES 3-5: convierte los monolíticos de lógica a módulos ES con cortes validados por parser real y agrupación ≤10.240 B; corre desde tools/generadores/.
"use strict";
const fs = require("fs");
const path = require("path");
const vm = require("vm");

const RAIZ = path.join(__dirname, "..", "..");
const ES = path.join(RAIZ, "es");
const LIMITE = 10240;

const FAMILIAS = {
  "ui.js": ["interfaz", "ui"],
  "tactica.js": ["futbol", "tactica"],
  "motor_partido.js": ["motor", "partido"],
  "desarrollo.js": ["cantera", "desarrollo"],
  "vestuario_mundo.js": ["mundo", "vestuario"],
  "negociacion.js": ["fichajes", "negociacion"],
  "prensa.js": ["prensa", "prensa"],
  "rumores.js": ["rumores", "rumores"],
  "engine.js": ["core", "engine"],
  "engine2.js": ["temporada", "engine2"],
};
const EXTRAIDAS = ["grlBase", "moralPct", "personalidadDe"];
const DATOS = ["LIBRES_2026", "LA_LIGA", "SEGUNDA_DIV", "PRIMERA_RFEF_G1", "PRIMERA_RFEF_G2",
  "SEGUNDA_RFEF_G1", "SEGUNDA_RFEF_G2", "SEGUNDA_RFEF_G3", "SEGUNDA_RFEF_G4", "SEGUNDA_RFEF_G5",
  "COMPETICIONES", "EQUIPOS_POR_COMP", "PLANTILLAS_L1", "PLANTILLAS_L2", "PLANTILLA_BARCA_ATLETIC",
  "PLANTILLAS_R1", "PLANTILLAS_R2"];
const RE_DECL = /^(?:export )?(?:async )?function\s\*?\s*[A-Za-z_$]|^(?:export )?(?:const|let|var)\s[A-Za-z_$]|^window\.[A-Za-z_$][\w$]*\s*=/;

const { execFileSync } = require("child_process");
function compila(texto) {
  // validar como MÓDULO ES: vm.Script es parser CommonJS (no acepta export).
  // node --check con .mjs usa el parser de módulos real.
  const tmp = path.join(require("os").tmpdir(), `bloque_${process.pid}_${Date.now()}.mjs`);
  try {
    fs.writeFileSync(tmp, texto, "utf8");
    execFileSync(process.execPath, ["--check", tmp], { stdio: "pipe" });
    return true;
  } catch { return false; }
  finally { try { fs.unlinkSync(tmp); } catch {} }
}

// Divide un fuente en BLOQUES top-level que compilan individualmente.
function dividirEnBloques(src) {
  const lineas = src.split("\n");
  const inicios = [];
  for (let i = 0; i < lineas.length; i++) {
    if (RE_DECL.test(lineas[i])) inicios.push(i);
  }
  if (!inicios.length) return [{ texto: src, decls: [] }];
  // bloques candidatos: [inicios[i], inicios[i+1>)
  let bloques = [];
  for (let bi = 0; bi < inicios.length; bi++) {
    const desde = inicios[bi];
    const hasta = bi + 1 < inicios.length ? inicios[bi + 1] : lineas.length;
    bloques.push(lineas.slice(desde, hasta).join("\n"));
  }
  const preambulo = lineas.slice(0, inicios[0]).join("\n");
  // REPARACIÓN: fusionar bloques que no compilan con el siguiente (la
  // frontera cayó dentro de una declaración: p.ej. const multilínea con
  // otra línea que empieza por const dentro de un objeto... la regex es
  // estricta con inicio de línea, pero template literals multilínea pueden
  // contener líneas que parezcan declaraciones)
  const validados = [];
  let pendiente = preambulo.trim() ? preambulo : null;
  for (const b of bloques) {
    const candidato = pendiente ? pendiente + "\n" + b : b;
    if (compila(candidato) || !pendiente) {
      // un bloque suelto que no compila se fusiona con el siguiente
      if (!compila(candidato) && !pendiente) { pendiente = candidato; continue; }
      validados.push(candidato);
      pendiente = null;
    } else {
      pendiente = candidato;
    }
  }
  if (pendiente) {
    if (validados.length) validados[validados.length - 1] += "\n" + pendiente;
    else validados.push(pendiente);
  }
  return validados;
}

function declsDe(texto) {
  const nombres = [];
  const re = /^(?:export )?(?:async )?function\s*\*?\s*([A-Za-z_$][\w$]*)|^(?:export )?(?:const|let|var)\s+([A-Za-z_$][\w$]*)/gm;
  let m;
  while ((m = re.exec(texto))) nombres.push(m[1] || m[2]);
  return nombres;
}

function main() {
  // limpiar generación anterior
  for (const dir of new Set(Object.values(FAMILIAS).map(f => f[0]))) {
    const d = path.join(ES, dir);
    if (fs.existsSync(d)) for (const f of fs.readdirSync(d)) {
      if (f.endsWith(".js")) fs.unlinkSync(path.join(d, f));
    }
  }

  // 1. bloques + propietarios
  const bloquesPorMono = {};
  const propietario = {};
  for (const mono of Object.keys(FAMILIAS)) {
    let src = fs.readFileSync(path.join(RAIZ, mono), "utf8")
      .replace(/^"use strict";\s*\n/m, "");
    // desarrollo.js: las EXTRAIDAS (grlBase/moralPct/personalidadDe) viven en
    // futbol/comunes.js desde FASES 3-5; retirar sus DECLARACIONES del cuerpo
    // (las colisionarían con el import). Sus cuerpos están en comunes.js.
    if (mono === "desarrollo.js") {
      for (const nombre of EXTRAIDAS) {
        const re = new RegExp(`^function ${nombre}\\([\\s\\S]*?^\\}`, "m");
        if (re.test(src)) src = src.replace(re, `// (${nombre} extraída a es/futbol/comunes.js — FASES 3-5)`);
      }
    }
    // FASE 6 (ui.js): los handlers onclick se publican como window.X = ...
    // En módulos ES eso es una ESCRITURA al global; transformación mecánica
    // documentada: window.X = → const X = (el puente globalThis lo hace
    // es/app/expuestos.js, único sitio autorizado).
    if (mono === "ui.js") {
      // alias window.X = X; → se retiran (el puente expuestos.js publica la fn)
      src = src.replace(/^window\.[A-Za-z_$][\w$]*\s*=\s*[A-Za-z_$][\w$]*;\s*\n?/gm, "");
      // IIFE de arranque → es/app/arranque.js (invocación explícita; sin esto
      // se ejecutaría al IMPORTAR el módulo, antes de los puentes)
      src = src.replace(/\(function arranque\(\) \{[\s\S]*?\}\)\(\);/, "// (arranque trasladado a es/app/arranque.js — invocación explícita)");
      // arrows window.X = (…) => {…} → const X = (…)
      src = src.replace(/^(window\.[A-Za-z_$][\w$]*)\s*=/gm, (m, g) => "const " + g.slice("window.".length) + " =");
    }
    const bloques = dividirEnBloques(src);
    bloquesPorMono[mono] = bloques;
    for (const b of bloques) {
      for (const n of declsDe(b)) {
        if (propietario[n] && propietario[n] !== mono && !EXTRAIDAS.includes(n)) {
          console.error(`✗ COLISIÓN ${n}: ${propietario[n]} y ${mono}`); process.exit(1);
        }
        propietario[n] = mono;
      }
    }
  }

  // 2. generar por familia
  const avisosUI = [];
  for (const [mono, [dir, base]] of Object.entries(FAMILIAS)) {
    const propios = new Set(bloquesPorMono[mono].flatMap(b => declsDe(b)));
    function importsDe(limpioTxt, cuerpoGrupo) {
      const porOrigen = new Map();
      const usadosDatos = new Set();
      const deComunes = [];
      // declarados en ESTE grupo (no en toda la familia): un uso top-level de
      // un símbolo declarado en OTRA parte de la familia necesita import intra-familia
      const declsAqui = new Set(declsDe(cuerpoGrupo));
      const usa = (nombre) => nombre === "$"
        ? /\$\(/.test(limpioTxt) || /\$\s/.test(limpioTxt)   // v4fix: $ no es \w, \b$\b nunca matchea
        : new RegExp(`\\b${nombre}\\b`).test(limpioTxt);
      for (const nombre of Object.keys(propietario)) {
        if (declsAqui.has(nombre) || EXTRAIDAS.includes(nombre)) continue;
        if (usa(nombre)) {
          const origen = propietario[nombre];
          if (!porOrigen.has(origen)) porOrigen.set(origen, new Set());
          porOrigen.get(origen).add(nombre);
        }
      }
      for (const n of EXTRAIDAS) {
        // las extraídas viven en futbol/comunes aunque su propietario ORIGINAL
        // las hubiera declarado: cualquier módulo que las USE las importa de ahí
        if (new RegExp(`\\b${n}\\b`).test(limpioTxt)) deComunes.push(n);
      }
      for (const d of DATOS) {
        if (new RegExp(`\\b${d}\\b`).test(limpioTxt)) usadosDatos.add(d);
      }
      const lines = [];
      for (const [origen, nombres] of porOrigen) {
        const dirO = FAMILIAS[origen][0];
        const rel = path.relative(path.join(ES, dir), path.join(ES, dirO)).split(path.sep).join("/");
        const pref = rel.startsWith(".") ? rel : "./" + rel;
        if (origen === mono) {
          // INTRA-FAMILIA: importar de la PARTE concreta que declara el
          // símbolo (no del índice, que reexporta desde este módulo y
          // provocaría un ciclo de evaluación con uso top-level).
          const nombresConOrigen = [...nombres].map(n => ({ n, parte: parteDeSimbolo.get(n) }));
          // agrupar por parte
          const porParte = new Map();
          for (const { n, parte } of nombresConOrigen) {
            if (!porParte.has(parte)) porParte.set(parte, []);
            porParte.get(parte).push(n);
          }
          for (const [parte, ns] of porParte) {
            lines.push(`import { ${ns.sort().join(", ")} } from "./${path.basename(parte)}";`);
          }
        } else {
          lines.push(`import { ${[...nombres].sort().join(", ")} } from "${pref}/index.js";`);
        }
      }
      if (deComunes.length) {
        const rel = path.relative(path.join(ES, dir), path.join(ES, "futbol")).split(path.sep).join("/");
        const pref = rel.startsWith(".") ? rel : "./" + rel;
        lines.push(`import { ${deComunes.sort().join(", ")} } from "${pref}/comunes.js";`);
      }
      if (usadosDatos.size) {
        const rel = path.relative(path.join(ES, dir), path.join(ES, "datos")).split(path.sep).join("/");
        const pref = rel.startsWith(".") ? rel : "./" + rel;
        lines.push(`import { ${[...usadosDatos].sort().join(", ")} } from "${pref}/index.js";`);
      }
      return lines;
    }

    // agrupar bloques en módulos ≤ LIMITE
    const bloques = bloquesPorMono[mono];
    const grupos = [];
    let actual = [], tamActual = 0;
    for (const b of bloques) {
      const tamB = Buffer.byteLength(b, "utf8");
      // estimación inicial: cuerpo + cabeceras; los imports reales se recalculan
      const est = tamB + (actual.reduce((a, x) => a + Buffer.byteLength(x, "utf8"), 0));
      if (est + 2200 > LIMITE && actual.length) { grupos.push(actual); actual = []; }
      actual.push(b);
    }
    if (actual.length) grupos.push(actual);

    // mapa símbolo → fichero de parte (para imports intra-familia). Se
    // reconstruye tras cada división: los nombres son deterministas por índice.
    const parteDeSimbolo = new Map();
    function reconstruirMapa() {
      parteDeSimbolo.clear();
      grupos.forEach((g, ix) => {
        const nombreF = grupos.length === 1 ? `${base}.js` : `${base}.${String(ix).padStart(2, "0")}.js`;
        for (const n of declsDe(g.join("\n\n"))) parteDeSimbolo.set(n, path.join(ES, dir, nombreF));
      });
    }
    reconstruirMapa();

    // refinar: división iterativa con imports y export REALES
    let guardia = 0;
    while (true) {
      guardia++;
      if (guardia > 200) { console.error(`✗ ${mono}: no converge`); process.exit(1); }
      let dividido = false;
      for (let gi = 0; gi < grupos.length; gi++) {
        const g = grupos[gi];
        const cuerpo = g.join("\n\n");
        const limpio = cuerpo.replace(/\/\/[^\n]*/g, "").replace(/\/\*[\s\S]*?\*\//g, "");
        const importLines = importsDe(limpio, cuerpo);
        const decls = declsDe(cuerpo).filter(n => !(mono === "desarrollo.js" && EXTRAIDAS.includes(n)));
        const exportLine = `export { ${decls.sort().join(", ")} };`;
        const total = Buffer.byteLength(cuerpo, "utf8") + 260 +
          Buffer.byteLength(importLines.join("\n"), "utf8") + Buffer.byteLength(exportLine, "utf8");
        if (total <= LIMITE) continue;
        if (g.length <= 1) {
          // EXCEPCIÓN DOCUMENTADA (FASE 6): funciones de vista gigantes de ui.js
          // (vistaTactica 18.5 KB, abrirReplay 10.4 KB, vistaPrensa 9.2 KB).
          // Partir su cuerpo rompería la paridad byte a byte (regla de oro del
          // auditor). Se emiten como módulo individual que EXCEDE el límite,
          // marcado en el propio fichero y en el historial.
          if (mono === 'ui.js') {
            avisosUI.push(`EXCEPCIÓN 10KiB: bloque indivisible ${total} B (${g[0].slice(0, 40).replace(/\n.*/s, '')}...)`);
            continue; // se emite como está (validado por sintaxis)
          }
          console.error(`✗ ${mono}: bloque indivisible ${total} B: ${g[0].slice(0, 60)}`); process.exit(1);
        }
        const mitad = Math.ceil(g.length / 2);
        grupos.splice(gi, 1, g.slice(0, mitad), g.slice(mitad));
        reconstruirMapa();
        dividido = true;
        break;
      }
      if (!dividido) break;
    }

    // escribir módulos
    const archivos = [];
    grupos.forEach((g, ix) => {
      const cuerpo = g.join("\n\n");
      const limpio = cuerpo.replace(/\/\/[^\n]*/g, "").replace(/\/\*[\s\S]*?\*\//g, "");
      const importLines = importsDe(limpio, cuerpo);
      const decls = declsDe(cuerpo).filter(n => !(mono === "desarrollo.js" && EXTRAIDAS.includes(n)));
      const nombreF = grupos.length === 1 ? `${base}.js` : `${base}.${String(ix).padStart(2, "0")}.js`;
      const modulo = `// FASES 3-5 — ${mono} (${ix + 1}/${grupos.length}). Conversión desde el monolítico
// con cortes en fronteras de declaración VALIDADAS POR PARSER. Paridad:
// tools/test_paridad_logica.js. El juego real carga los monolíticos.
${importLines.join("\n")}

${cuerpo.trimEnd()}

export { ${decls.sort().join(", ")} };
`;
      const bytes = Buffer.byteLength(modulo, "utf8");
      const esExcepcion = mono === 'ui.js' && bytes > LIMITE && grupos.some(gg => gg.length === 1 && Buffer.byteLength(gg[0], "utf8") + 260 >= LIMITE);
      if (bytes > LIMITE && !esExcepcion) { console.error(`✗ ${dir}/${nombreF}: ${bytes} B`); process.exit(1); }
      if (esExcepcion) console.log(`  ⚠ EXCEPCIÓN: ${dir}/${nombreF} = ${bytes} B (función de vista indivisible, paridad > límite)`);
      // VALIDACIÓN FINAL: sintaxis del módulo completo antes de escribir
      if (!compila(modulo)) { console.error(`✗ ${dir}/${nombreF}: NO COMPILA tras generar`); process.exit(1); }
      fs.writeFileSync(path.join(ES, dir, nombreF), modulo, "utf8");
      archivos.push({ nombreF, decls, bytes });
    });

    let indice = `// FASES 3-5 — índice de ${dir}/ (API de ${mono}).\n`;
    for (const a of archivos) indice += `export * from "./${a.nombreF}";\n`;
    if (mono === "desarrollo.js") {
      const rel = path.relative(path.join(ES, dir), path.join(ES, "futbol")).split(path.sep).join("/");
      const pref = rel.startsWith(".") ? rel : "./" + rel;
      indice += `export { ${EXTRAIDAS.join(", ")} } from "${pref}/comunes.js";\n`;
    }
    fs.writeFileSync(path.join(ES, dir, "index.js"), indice, "utf8");
    console.log(`${dir}/: ${archivos.length} módulos · max ${Math.max(...archivos.map(a => a.bytes))} B · exports ${archivos.reduce((a, b) => a + b.decls.length, 0)} (de ${propios.size})`);
  }

  // 3. comunes.js
  const devSrc = fs.readFileSync(path.join(RAIZ, "desarrollo.js"), "utf8");
  const extraer = (nombre) => {
    const re = new RegExp(`^function ${nombre}\\([\\s\\S]*?^\\}`, "m");
    const m = devSrc.match(re);
    if (!m) { console.error(`✗ ${nombre} no está en desarrollo.js`); process.exit(1); }
    return m[0];
  };
  const comunes = `// FASES 3-5 — funciones compartidas extraídas de desarrollo.js (rompen el
// ciclo engine↔desarrollo; cuerpos idénticos al monolítico).
// Dependencias: clamp, pick y PERSONALIDADES viven en engine.js (core).
import { clamp, pick } from "../core/index.js";
import { PERSONALIDADES } from "../cantera/index.js";
${EXTRAIDAS.map(extraer).join("\n\n")}

export { ${EXTRAIDAS.join(", ")} };
`;
  if (!compila(comunes)) { console.error("✗ comunes.js no compila"); process.exit(1); }
  fs.writeFileSync(path.join(ES, "futbol", "comunes.js"), comunes, "utf8");
  console.log(`futbol/comunes.js: ${EXTRAIDAS.join(", ")}`);
}
main();
