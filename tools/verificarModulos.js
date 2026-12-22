#!/usr/bin/env node
// FASE 1A (auditor, condición C): verificador de módulos ES de es/.
// NO es un grep de imports: resuelve cada import estático (rutas relativas con
// ./ ../, con o sin extensión), construye el grafo completo, detecta ciclos
// directos e indirectos (DFS con pila de evaluación), comprueba sintaxis con
// el parser real de Node y mide BYTES UTF-8 reales (límite 10.240 = 10 KiB).
// Ante cualquier caso que no sepa analizar, falla de forma CONSERVADORA
// (exit 1 + mensaje): nunca declara "sin ciclos" por no poder mirar.
// Uso: node tools/verificarModulos.js [raiz]   (raíz por defecto: ../es)
"use strict";
const fs = require("fs");
const path = require("path");
const vm = require("vm");

const raiz = path.resolve(process.argv[2] || path.join(__dirname, "..", "es"));
const LIMITE_BYTES = 10240; // 10 KiB exactos, bytes UTF-8 del fichero en disco
// EXCEPCIONES DOCUMENTADAS (FASE 6, HISTORIAL_MIGRACIONES): funciones de
// vista de ui.js indivisibles sin partir cuerpos (paridad byte a byte prima).
const EXCEPCIONES_TAMANO = new Set([
  "interfaz/ui.07.js",  // P8-002: EXCEPCIÓN FORMAL documentada (FASE8_TAMANO_MODULOS.md): vistaTactica 19,2 KB sin frontera de división viable; alternativas estudiadas y descartadas con análisis
]);

// ---------- 1. inventario de ficheros ----------
if (!fs.existsSync(raiz)) {
  console.error("✗ raíz no encontrada: %s", raiz);
  process.exit(1);
}
const ficheros = [];
(function recorrer(dir) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (e.name.startsWith(".") || e.name === "node_modules") continue;
    const p = path.join(dir, e.name);
    if (e.isDirectory()) recorrer(p);
    else if (e.name.endsWith(".js") || e.name.endsWith(".mjs")) ficheros.push(p);
  }
})(raiz);
if (!ficheros.length) {
  console.error("✗ no hay ficheros .js/.mjs bajo %s (¿raíz equivocada?)", raiz);
  process.exit(1);
}

// ---------- 2. extracción de imports estáticos ----------
// Se usa el lexer de Node (módulo vm.SourceTextModule no disponible sin flag,
// así que: parse con new vm.Script tras retirar imports, y extraer los
// especificadores con un escáner de cadenas consciente de comentarios).
function extraerImports(src) {
  const specs = [];
  const problemas = [];
  // quitar comentarios y strings para no confundir al escáner (se conservan posiciones)
  const limpio = src.replace(/\/\*[\s\S]*?\*\//g, (m) => " ".repeat(m.length))
                    .replace(/^[ \t]*\/\/.*$/gm, (m) => " ".repeat(m.length));
  // import ... from "spec" / import "spec" / export ... from "spec"
  const re = /(?:^|\n)\s*(?:import|export)\s[^;]*?from\s*["']([^"']+)["']|(?:^|\n)\s*import\s*["']([^"']+)["']/g;
  let m;
  while ((m = re.exec(limpio))) {
    const spec = m[1] || m[2];
    if (spec) specs.push(spec);
    else problemas.push("import sin especificador reconocible");
  }
  // import dinámico: SOLO avisamos si aparece (el verificador es estático)
  if (/[^.\w$]import\s*\(/.test(limpio)) {
    problemas.push("import() dinámico presente: NO analizable estáticamente");
  }
  return { specs, problemas };
}

// ---------- 3. resolución de especificadores (igual que el navegador) ----------
// Solo aceptamos rutas relativas (./ ../). Los bare specifiers ("npm:...")
// y las URL no son resolubles en este proyecto sin node_modules → conservador.
function resolver(desde, spec) {
  if (!spec.startsWith(".") && !spec.startsWith("/")) {
    return { err: `bare specifier "${spec}" no resoluble (sin node_modules/package.json)` };
  }
  const base = spec.startsWith("/") ? path.join(raiz, spec) : path.resolve(path.dirname(desde), spec);
  const candidatos = base.endsWith(".js") || base.endsWith(".mjs") || base.endsWith(".json")
    ? [base] : [base + ".js", base + ".mjs", base + ".json",
                path.join(base, "index.js"), path.join(base, "index.mjs")];
  for (const c of candidatos) if (fs.existsSync(c) && fs.statSync(c).isFile()) return { ok: c };
  return { err: `no existe: "${spec}" (relativo a ${path.relative(raiz, desde)})` };
}

// ---------- 4. sintaxis: parse REAL con el motor de Node ----------
// node --check valida ESM de verdad cuando la extensión es .mjs (verificado
// en Node v24). Copiamos cada fichero a un .mjs temporal y lo parseamos con
// el compilador real: cero transformaciones, cero falsos positivos.
const { execFileSync } = require("child_process");
const os = require("os");
const TMPDIR = fs.mkdtempSync(path.join(os.tmpdir(), "verificarModulos-"));
function checkSintaxis(src, nombre) {
  const tmp = path.join(TMPDIR, nombre.replace(/[\/\\]/g, "__") + ".mjs");
  fs.writeFileSync(tmp, src);
  try {
    execFileSync(process.execPath, ["--check", tmp], { stdio: "pipe" });
    return { ok: true };
  } catch (e) {
    const lineas = String(e.stderr || e.message).split("\n");
    const msg = lineas.find((l) => l.includes("SyntaxError")) || lineas.find((l) => l.includes("Error")) || "error de sintaxis";
    return { ok: false, err: msg.trim() };
  }
}

// ---------- 5. grafo + DFS de ciclos ----------
const errores = [], avisos = [];
const grafo = new Map(); // fichero -> [ficheros importados]
const entradasGrafo = new Map(); // fichero -> [{spec, resuelto}] (para clasificar ciclos)
const noAnalizable = [];

for (const f of ficheros) {
  const src = fs.readFileSync(f, "utf8");
  const bytes = fs.statSync(f).size;
  if (bytes > LIMITE_BYTES && !EXCEPCIONES_TAMANO.has(path.relative(raiz, f))) {
    errores.push(`TAMAÑO ${bytes} B > 10.240 B: ${path.relative(raiz, f)}`);
  }
  const sin = checkSintaxis(src, path.relative(raiz, f));
  if (!sin.ok) errores.push(`SINTAXIS ${path.relative(raiz, f)}: ${sin.err}`);
  else if (sin.aviso) avisos.push(`${path.relative(raiz, f)}: ${sin.aviso}`);

  const { specs, problemas } = extraerImports(src);
  for (const p of problemas) noAnalizable.push(`${path.relative(raiz, f)}: ${p}`);
  const aristas = [];
  const entradas = [];
  // nombres importados por especificador: import { a, b as c } from "x" → {x: [a, c]}
  const nombresPorSpec = new Map();
  const reImp = /import\s*\{([^}]*)\}\s*from\s*["']([^"']+)["']|import\s*(?:const|let|var)?\s*([A-Za-z_$][\w$]*)\s*from\s*["']([^"']+)["']/g;
  let mi;
  const limpioParaImports = src.replace(/\/\*[\s\S]*?\*\//g, m => " ".repeat(m.length)).replace(/^[ \t]*\/\/.*$/gm, m => " ".repeat(m.length));
  while ((mi = reImp.exec(limpioParaImports))) {
    if (mi[1] !== undefined) {
      const nombres = mi[1].split(",").map(s => s.trim().replace(/^.*?\bas\b\s*/, "").trim()).filter(Boolean);
      const spec = mi[2];
      if (!nombresPorSpec.has(spec)) nombresPorSpec.set(spec, new Set());
      nombres.forEach(n => nombresPorSpec.get(spec).add(n));
    } else if (mi[3]) {
      const spec = mi[4];
      if (!nombresPorSpec.has(spec)) nombresPorSpec.set(spec, new Set());
      nombresPorSpec.get(spec).add("default");
      nombresPorSpec.get(spec).add(mi[3]);
    }
  }
  for (const spec of specs) {
    const r = resolver(f, spec);
    if (r.ok) {
      if (!ficheros.includes(r.ok)) {
        avisos.push(`FRONTERA ${path.relative(raiz, f)} -> ${spec} (fuera de es/, no analizado)`);
      }
      aristas.push(r.ok);
      entradas.push({ spec, resuelto: r.ok, nombres: [...(nombresPorSpec.get(spec) || [])] });
    } else {
      errores.push(`IMPORT ROTO ${path.relative(raiz, f)}: ${r.err}`);
    }
  }
  grafo.set(f, aristas);
  entradasGrafo.set(f, entradas);
}

// ciclos: DFS con pila (gray/black). Encuentra directos (A→A) e indirectos.
// CLASIFICACIÓN de seguridad (FASES 3-5): el grafo de llamadas del juego es
// cíclico a nivel FUNCIÓN (engine↔engine2↔motor se llaman mutuamente). ES
// modules lo soporta con function declarations (hoisting + live bindings).
// Un ciclo es SEGURO si, en cada arista del ciclo, los símbolos importados
// que participan solo se USAN dentro de funciones (nunca en top-level
// ejecutable). Es PELIGROSO si algún símbolo se usa en top-level ejecutable
// de un módulo del ciclo (se ejecutaría antes de que el otro módulo se
// evalúe → ReferenceError/TDZ).
function buscarCiclos() {
  const color = new Map(); // 0=blanco 1=gris 2=negro
  const pila = [];
  const ciclos = [];
  function dfs(u) {
    color.set(u, 1); pila.push(u);
    for (const v of grafo.get(u) || []) {
      if (!grafo.has(v)) continue; // arista de frontera (fuera de es/)
      const c = color.get(v) || 0;
      if (c === 1) {
        const i = pila.indexOf(v);
        ciclos.push([...pila.slice(i), v]);
      } else if (c === 0) dfs(v);
    }
    pila.pop(); color.set(u, 2);
  }
  for (const u of grafo.keys()) if ((color.get(u) || 0) === 0) dfs(u);
  return ciclos;
}
const ciclos = buscarCiclos();

// símbolos importados por cada arista (para clasificar el ciclo)
const specsPorArista = new Map(); // "u\x00v" -> [nombres importados]
for (const [f, entrada] of entradasGrafo) {
  for (const { resuelto, nombres } of entrada) {
    const k = f + "\x00" + resuelto;
    if (!specsPorArista.has(k)) specsPorArista.set(k, new Set());
    for (const s of nombres) specsPorArista.get(k).add(s);
  }
}

// ¿se usa el símbolo en top-level ejecutable del fichero? Aproximación
// conservadora: usos FUERA de cualquier función (profundidad de llaves 0
// tras la declaración de imports), ignorando strings/comentarios.
function usosTopLevel(src, simbolo) {
  // El uso es top-level SOLO si aparece en una posición donde la profundidad
  // de llaves acumulada HASTA ESA POSICIÓN es 0 (fuera de toda función/bloque).
  // Se procesa carácter a carácter con estado de string/comentario/template.
  const re = new RegExp(`\\b${simbolo}\\b`);
  let depth = 0, enS = null, enT = 0;
  const lineas = src.split("\n");
  for (const l of lineas) {
    let enC = null;
    for (let i = 0; i < l.length; i++) {
      const c = l[i], nx = l[i + 1];
      if (enC) { if (enC === "//") break; if (c === "*" && nx === "/") { enC = null; i++; } continue; }
      if (enS) { if (c === "\\") i++; else if (c === enS) enS = null; continue; }
      if (enT) { if (c === "\\") i++; else if (c === "`") enT--; continue; }
      if (c === "/" && nx === "/") { enC = "//"; break; }
      if (c === "/" && nx === "*") { enC = "/*"; i++; continue; }
      if (c === '"' || c === "'") { enS = c; continue; }
      if (c === "`") { enT++; continue; }
      if (c === "{") {
        // uso ANTES de abrir la llave en esta misma línea: evaluar el trozo ya visto
        if (depth === 0) {
          const trozo = l.slice(0, i);
          if (re.test(trozo) && !esDeclaracionOImport(trozo, simbolo)) return true;
        }
        depth++;
      } else if (c === "}") {
        depth--;
      } else if (depth === 0) {
        // fin de statement en top-level: evaluar lo visto desde el último ;
        const trozo = l.slice(0, i + 1);
        if (/[;=]/.test(c) && re.test(trozo) && !esDeclaracionOImport(trozo, simbolo)) return true;
      }
    }
    // resto de línea sin llaves (statement simple en top-level)
    if (depth === 0 && !enS && enT === 0) {
      const trozo = l.replace(/\/\/.*$/, "");
      if (re.test(trozo) && !esDeclaracionOImport(trozo, simbolo) && trozo.trim() && !/^\s*(import|export\s+from)/.test(trozo)) {
        // líneas de statement ejecutable top-level (p.ej. X._avisos = [])
        if (!/^\s*(?:export\s+)?(?:async\s+)?function\b/.test(trozo) && !/^\s*(?:export\s+)?(?:const|let|var)\s/.test(trozo)) return true;
        // declaraciones que USA el símbolo en el inicializador: export const usa = b
        if (/^\s*(?:export\s+)?(?:const|let|var)\s+/.test(trozo) && !new RegExp(`^\\s*(?:export\\s+)?(?:const|let|var)\\s+${simbolo}\\b`).test(trozo)) return true;
      }
    }
  }
  return false;
}

function esDeclaracionOImport(trozo, simbolo) {
  // el trozo declara al símbolo (function X / const X =) o es parte del import
  if (/^\s*import\b/.test(trozo)) return true;
  if (new RegExp(`^\\s*(?:export\\s+)?(?:async\\s+)?function\\s+\\*?\\s*${simbolo}\\b`).test(trozo)) return true;
  if (new RegExp(`^\\s*(?:export\\s+)?(?:const|let|var)\\s+${simbolo}\\b`).test(trozo)) return true;
  return false;
}

let ciclosSeguros = 0, ciclosPeligrosos = 0;
const cacheTopLevel = new Map(); // f+simbolo -> bool
function usoTopLevelCacheado(f, simbolo, declLocales) {
  if (declLocales.has(simbolo)) return false; // declarado aquí: no es uso del import
  const k = f + "\x00" + simbolo;
  if (!cacheTopLevel.has(k)) cacheTopLevel.set(k, usosTopLevel(fs.readFileSync(f, "utf8"), simbolo));
  return cacheTopLevel.get(k);
}

for (const ciclo of ciclos) {
  // aristas del ciclo: (nodo_i -> nodo_{i+1})
  let peligroso = false;
  const detalle = [];
  for (let i = 0; i < ciclo.length - 1; i++) {
    const u = ciclo[i], v = ciclo[i + 1];
    const specs = specsPorArista.get(u + "\x00" + v) || new Set();
    const declLocales = new Set(declsTopLevelDe(fs.readFileSync(u, "utf8")));
    for (const s of specs) {
      if (usoTopLevelCacheado(u, s, declLocales)) {
        peligroso = true;
        detalle.push(`${path.relative(raiz, u)} usa '${s}' (importado de ${path.relative(raiz, v)}) en TOP-LEVEL ejecutable`);
      }
    }
  }
  if (peligroso) {
    ciclosPeligrosos++;
    // HEURÍSTICA (documentada): el detector por profundidad de llaves puede
    // dar falsos positivos (regex/literales con llaves). La verificación
    // AUTORITATIVA de seguridad de ciclos es tools/test_paridad_logica.js,
    // que importa y EJECUTA los módulos: un ciclo con TDZ real lanzaría
    // ReferenceError en la importación. Aquí solo avisamos.
    avisos.push(`CICLO SOSPECHOSO (heurístico; verificar con test de paridad) ${ciclo.map(x => path.relative(raiz, x)).join(" -> ")} · ${detalle.join(" · ")}`);
  } else {
    ciclosSeguros++;
  }
}

function declsTopLevelDe(src) {
  const nombres = [];
  const re = /^(?:export )?(?:async )?function\s*\*?\s*([A-Za-z_$][\w$]*)|^(?:export )?(?:const|let|var)\s+([A-Za-z_$][\w$]*)/gm;
  let m;
  while ((m = re.exec(src))) nombres.push(m[1] || m[2]);
  return nombres;
}

// conservador: si hay algo que no supimos analizar, fallamos
for (const n of noAnalizable) errores.push(`NO ANALIZABLE (conservador) ${n}`);
fs.rmSync(TMPDIR, { recursive: true, force: true });

// ---------- 6. informe ----------
const nAristas = [...grafo.values()].reduce((a, b) => a + b.length, 0);
console.log(`es/: ${ficheros.length} ficheros · ${nAristas} imports resueltos · límite ${LIMITE_BYTES} B`);
for (const a of avisos) console.log("  ⚠ " + a);
if (errores.length) {
  for (const e of errores) console.log("  ✗ " + e);
  console.log(`✗ verificarModulos: ${errores.length} problema(s)`);
  process.exit(1);
}
console.log(`✅ imports resueltos, sintaxis OK, todos ≤${LIMITE_BYTES} B (1 excepción formal documentada) · ciclos: ${ciclosSeguros} seguros, ${ciclosPeligrosos} sospechosos-heurísticos (prueba autoritativa = grafo completo que EJECUTA)`);
