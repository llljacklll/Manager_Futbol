<!--
DOCUMENTO HISTÓRICO.
Describe el estado del repositorio en una fase de migración ya completada.
No utilizar como instrucciones actuales de desarrollo.
Consultar README.md (raíz) y docs/README.md (índice de docs).
-->

> **ARCHIVO HISTÓRICO:** este documento describe un estado del repositorio
> anterior al actual. Se conserva por trazabilidad. Para trabajar con la
> versión vigente, consulta `README.md` y `docs/README.md`.

# INFORME FASE 1A — Ejecución autorizada (commit de partida 9540d7b)

Fecha: 2026-12-20 · Estado: **1A completada** · 1B y 1C: **no autorizadas, no ejecutadas**.

## 1. Las tres condiciones técnicas del auditor

| Condición | Cómo se cumplió |
|---|---|
| **A. El piloto no debe contaminar el juego** | `index_modulos.html` es un entorno experimental independiente: carga SOLO el módulo ES (un único `<script type="module">`), nunca el monolítico. El juego real (`manager-futbol-espana.html`, JS inline) no lo carga nunca. En 1B (diseño ya actualizado): prohibido cargar juntos el monolítico y el módulo del mismo símbolo; el puente `globalThis` será referencia de solo lectura para el código legacy, con el módulo ES como única fuente escribible. |
| **B. Los 9 ficheros con efectos de carga** | Nueva sección **MAPA_DEPENDENCIAS §13b** con la taxonomía pedida por fichero: globals creados/modificados, datos construidos al importar, registro de eventos/DOM, presuposición de orden, evaluación múltiple. Conclusiones verificadas con comandos: (1) 7 de los 9 solo construyen datos (`const` con literales: POSCAMPOS, POR, ATRIBUTOS_ENTRENO, TIPOS_CONVERSACION, NOMBRES_ENTRENADORES, PERIODISTAS, PESTANAS…) — sin fuga de globals, sin DOM, sin orden; (2) las 46 asignaciones `window.X = fn` de ui.js están DENTRO de funciones, no son efectos de carga; (3) el único efecto condicionado al entorno es `if (typeof module !== "undefined")` de `data_real.js:242` (no-op en navegador, export en Node) y desaparecerá al convertir a ES Modules; (4) ningún fichero toca el DOM ni registra eventos al cargar. La 1A no cambió ninguno: diff 0 en los 14 monolíticos. La §12 del MAPA se reformuló con el texto exacto propuesto por el auditor. |
| **C. Verificador de ciclos de verdad** | `tools/verificarModulos.js` resuelve especificadores reales (relativos con/sin extensión, `dir/`→`index.js/.mjs`), construye el grafo completo y detecta ciclos directos e indirectos con DFS (pila gris/negra). Sintaxis validada con el parser REAL de Node (copia `.mjs` temporal + `node --check` — sin regex ni transformaciones). Tamaño en **bytes UTF-8 reales de disco** con límite 10.240 B. Conservador: bare specifier no resoluble, `import()` dinámico o caso no analizable → error + exit 1, nunca silencio. Imports hacia fuera de `es/` se marcan como FRONTERA (avisados, no analizados). Probado con 6 fixtures positivo/negativo: **6/6** (verdete: 0; ciclo directo: 1 error; ciclo indirecto A→B→C→A: 1 error; import roto + bare: 2; tamaño 11.027 B + sintaxis: 2; import dinámico: 1 NO ANALIZABLE). |

## 2. Corrección de la errata y matiz

- `PESTANAS` (ui.js:14) es el símbolo real. **`PEESTANAS` no existe en ningún
  fichero del proyecto** (verificado con grep sobre código y docs): la errata
  solo apareció en mi mensaje de chat anterior, no en los documentos. Aun así
  queda registrado aquí para evitar confusión.
- La conclusión de riesgos de orden quedó reformulada en el MAPA §12 con la
  formulación del auditor: *"No se han detectado dependencias de orden
  inseguras en la carga actual de los monolíticos. La conversión a ES Modules
  requiere una nueva validación de los nueve ficheros con efectos de carga"*.
- Errata propia detectada y corregida durante la ejecución: mi diseño decía
  que `SCHEMA_V` estaba en engine.js; está en **ui.js:12**. El andamio NO
  duplica ninguna constante (no hay `VERSION_ESQUEMA`/`VERSION_MOTOR` en el
  punto de entrada: el propietario sigue siendo el monolítico).

## 3. Archivos creados, modificados y eliminados

**Creados (23):**
- `es/` — 16 directorios con su `README.md` (app, core, datos, futbol,
  futbol/tactica, motor, temporada, fichajes, cantera, mundo, prensa,
  rumores, persistencia, interfaz, tests, tools)
- `es/app/iniciarAplicacion.js` — punto de entrada (andamio, sin lógica)
- `index_modulos.html` — entorno experimental (un solo script module)
- `tools/verificarModulos.js` — verificador real de módulos
- `tools/test_verificarModulos.js` — runner con los 6 casos pos/neg
- `docs/INFORME_FASE1A.md` (este informe, copiado a download/)

**Modificados (5, ninguno del juego):**
- `docs/MAPA_DEPENDENCIAS.md` — §12 reformulada + §13b nueva (taxonomía B)
- `docs/FASE1A_DISENO.md` — condiciones A/B/C incorporadas + registro de ejecución
- `PENDIENTE_PROGRESS.md` — Pasada 12
- `scripts/fase0_analisis.py` — genera §13b (regenerado con cifras idénticas)
- `README_ESTRUCTURA.md` — referencia a es/ y a las tools nuevas

**Eliminados: 0. Los 14 monolíticos, tests previos, src/ y el HTML
entregable: intactos (ver §4).**

## 4. Prueba de que el juego no cambió (condiciones 4-6 y 8)

- `git diff 9540d7b` limitado al juego (14 monolíticos + tests + tools
  previas + index.html + src/): **vacío**.
- SHA-256 del entregable `download/manager-futbol-espana.html`:
  `5c6c7a7d71b6808d…` **idéntico** antes y después de la 1A.
- Batería completa tras la 1A (misma sesión, commit de partida 9540d7b):
  - `test_motor.js` 111/111 ✓ exit 0
  - `test_subbuteo.js` 27/27 ✓ exit 0
  - `test_auditoria.js` 27 OK exit 0 ("TODAS LAS CORRECCIONES VERIFICADAS")
  - `test_prensa.js` 19/19 ✓ exit 0
  - `test_rumores.js` 17/17 ✓ exit 0
  - `auditoria_subbuteo.js` 36 ✓ exit 0 (APROBADA, 1 aviso informativo)
  - `verificar_lesiones.js` OK (0 goles fantasma, M6=0)
  - `tools/comprobarTamanoArchivos.js src` → 82/82 ≤10 KB
  - `tools/verificarModulos.js` → es/ verde (1 fichero, 0 problemas)
  - `tools/test_verificarModulos.js` → 6/6
  - Smoke navegador juego (`file://`): "JG OK", 0 errores de consola
  - Smoke `index_modulos.html` (`http://127.0.0.1`, servidor local temporal):
    título FASE 1A, módulo descargado (HTTP 200) y ejecutado, 0 errores

## 5. Hallazgos preexistentes reportados (no bloqueantes, sin tocar)

1. **`tools/comprobarTamanoArchivos.js` sobre la raíz del juego da 20/112
   ficheros >10 KB** (14 monolíticos, 5 tests, `index.html` 18,3 KiB). Es
   estado preexistente: esa tool se creó en FASE 0 para vigilar `src/` y el
   código activo nuevo. Decisión pendiente para el auditor en 1B: ¿el límite
   de 10.240 B aplica a TODO fichero activo (exigiría partir monolíticos
   antes o durante la migración) o solo al código activo nuevo (`es/`)? Por
   ahora `es/` e `index_modulos.html`... nótese que `index_modulos.html`
   pesa 19.014 B (copia del index actual, 18.747 B): mismo criterio que el
   index original, decisión pendiente.
2. **`auditoria_subbuteo.js` es no determinista** (usa `Math.random` sin
   seed en sus fixtures): en 13 corridas de validación, G1 pasó siempre,
   pero C1 (presión ≥25%, obtuvo 24%) y E1 (crack > malo+3, obtuvo +3)
   fallan intermitentemente. No se relajaron umbrales. Propuesta 1B+:
   inyectar RNG con seed en las tools (P1 del auditor, ya anotado en el PLAN).

## 6. Nota sobre la inspección de documentos

El auditor indica que no pudo abrir los documentos alojados y que su revisión
se basa en lo compartido en el chat. En esta entrega se incluyen **copias
sueltas** en `download/` de los tres ficheros clave para revisión directa:
`FASE1A_DISENO.md`, `verificarModulos.js` y este informe, además del zip
completo con la fuente (`manager-futbol-espana-v3.2/fuente/docs/`).

## 7. Siguiente paso

**Solicitud de autorización para FASE 1B** conforme al diseño ya corregido
(condición A): piloto `libres_reales.js` → `es/datos/libresReales.js`,
cargado solo en el entorno experimental, con contrato de datos y sin doble
fuente de verdad. Sin autorización expresa, no se ejecuta nada.
