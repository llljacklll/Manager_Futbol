<!--
DOCUMENTO HISTÓRICO: fotografía de FASE 0.
No describe el estado actual de es/.
-->

> **INFORME HISTÓRICO — FASE 0:** este documento registra el estado
> de `src/` antes de la migración ES Modules. No debe interpretarse
> como descripción de la arquitectura actual `es/`.

# FASE 0 — Estado real de `src/` (validación punto B)

Respuesta directa a las 6 preguntas del auditor, verificada sobre el árbol del commit
con comandos (no de memoria). Conclusión anticipada: **`src/` NO es una modularización
en el sentido de la propuesta; es un espejo particionado de los monolíticos. La
modularización real (ES Modules con imports/exports) no existe todavía — es la FASE 1.**

## 1. ¿Qué son exactamente las 82 partes?

Fragmentos **generados automáticamente** por `scripts/modularizar.py` (pasada 9, v3.2):

- El script lee los 14 ficheros monolíticos en el orden de carga, los divide por
  límites de función/constante y escribe partes de ≤9.8 KiB en `src/<módulo>/<fichero>.NN.js`.
- `src/MANIFEST.json` registra qué partes forman cada módulo y en qué orden:
  `core` 3 · `datos` 17 · `motor` 7 · `sim` 4 · `liga` 15 · `extras` 14 · `ui` 22 = **82**.
- **No son módulos ES**: `grep -rlE "^(import|export)" src/` → **0 ficheros**. Son
  fragmentos de texto sin cabecera nipie; cada parte asume que las anteriores ya
  declararon sus símbolos en el scope global.

## 2. ¿Tienen imports y exports?

**No.** Cero `import` y cero `export` en las 82 partes. Las partes se concatenan
(`"\n\n".join(...)`) en un único `<script>` inline; la resolución de símbolos sigue
siendo el scope global implícito del orden de concatenación.

## 3. ¿Puede ejecutarse el juego utilizando exclusivamente `src/`?

**No directamente como módulos** (no hay imports). Solo funciona de dos maneras:

1. **Concatenadas**: `scripts/ensamblar.py` une las 82 partes en el orden del MANIFEST
   (equivalente byte a byte a la concatenación de los 14 monolíticos) y las inyecta
   en `index.html` como un único bloque `<script>` inline → HTML autocontenido.
2. **Fallback**: si `src/MANIFEST.json` no existe, el ensamblador usa los monolíticos.

## 4. ¿Qué archivo carga realmente el navegador?

**`download/manager-futbol-espana.html`** (HTML autocontenido, ~652 KiB): estructura
`index.html` + CSS + TODAS las partes concatenadas en un solo `<script>` inline.
El navegador **no carga** ni `src/` ni los monolíticos: carga un único HTML final.
`scripts/game/index.html` es la plantilla con el marcador `// [MOTOR]`; contiene
únicamente 2 tags `<script>` (el inline generado y el marcador residual).

## 5. ¿Qué archivos usan los tests y las tools?

**Los 14 monolíticos** (`scripts/game/*.js`), nunca `src/`: cada suite crea un contexto
`vm` y hace `runInContext(readFileSync(f))` sobre los monolíticos en el orden de carga
(verificado: 12 suites/tools, 0 referencias a `src/`). Los monolíticos son la fuente de
verdad de los tests; `src/` es un artefacto derivado.

## 6. ¿Cómo se garantiza que monolíticos y partes no diverjan?

Hoy, por **verificación del análisis** (no por construcción): `fase0_analisis.py` §8
re-concatena las partes de cada módulo y compara byte a byte con la concatenación de
los monolíticos correspondientes → resultado actual: **7/7 módulos OK** (verificado en
esta pasada). El flujo de trabajo real es: editar monolítico → `python3 modularizar.py`
(regenera src/) → `python3 ensamblar.py` (regenera HTML). Si se edita un monolítico y
no se regenera, src/ queda obsoleto — la verificación byte a byte lo detecta, pero nada
lo impide por construcción. Además `tools/comprobarTamanoArchivos.js src` confirma las
82 partes ≤10 KiB.

## Qué significa esto para la migración (Fase 1 en adelante)

- El particionado actual **sí aporta** el mapa de cortes limpios (límites de función
  ya probados) y la verificación de tamaños, pero **no aporta** aislamiento,
  dependencias explícitas ni propiedad de estado.
- La FASE 1A no parte de cero: reutiliza la estructura de carpetas de `src/` como
  referencia, pero los módulos ES se crearán con imports/exports explícitos
  (ver `FASE1A_DISENO.md`).
- Regla provisional anti-divergencia hasta la Fase 1: tras CUALQUIER edición de un
  monolítico, ejecutar `modularizar.py` + `ensamblar.py` + la verificación §8 de
  `fase0_analisis.py` (los tres pasos forman parte del protocolo de cada fase).

| Pregunta | Respuesta corta |
|---|---|
| ¿Fragmentos automáticos o módulos ES? | Fragmentos automáticos |
| ¿Imports/exports? | No (0 en 82 ficheros) |
| ¿Juego ejecutable solo con src/? | Solo tras concatenar (ensamblador) |
| ¿Qué carga el navegador? | `download/manager-futbol-espana.html` (inline) |
| ¿Qué usan los tests? | Los 14 monolíticos en `vm` |
| ¿Anti-divergencia? | Verificación byte a byte §8 (7/7 OK), no por construcción |
