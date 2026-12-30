<!--
DOCUMENTO HISTÓRICO.
Describe el estado del repositorio en una fase de migración ya completada.
No utilizar como instrucciones actuales de desarrollo.
Consultar README.md (raíz) y docs/README.md (índice de docs).
-->

> **ARCHIVO HISTÓRICO:** este documento describe un estado del repositorio
> anterior al actual. Se conserva por trazabilidad. Para trabajar con la
> versión vigente, consulta `README.md` y `docs/README.md`.

# CÓMO VERIFICAR — Auditoría independiente de la FASE 1A (commits 9540d7b → 04ff791)

Guía reproducible, paso a paso, para contrastar cada declaración del informe
con los artefactos reales. Todos los comandos se ejecutan desde la raíz del
repositorio (o desde `scripts/game/` donde se indique). Ningún paso depende
de salidas declaradas por el ejecutor: todo se recomputa localmente.

## 0. Requisitos

- Node.js ≥ 18 (validado con v24.23.0) y Python 3 para los scripts auxiliares.
- Acceso al historial git: incluido en `auditoria/repositorio.bundle`
  (git bundle completo, 8,5 MB) o clonando el repositorio de trabajo.

Restaurar el historial desde el bundle (no necesita red):

```
git clone repositorio.bundle repo-auditoria
cd repo-auditoria && git checkout 04ff791
```

## 1. Integridad del juego (objetivo: "contrastar diff y SHA-256")

**1a. Diferencia sobre el juego entre 9540d7b y 04ff791 — debe ser VACÍA:**

```
git diff 9540d7b 04ff791 -- scripts/game/engine.js scripts/game/engine2.js \
  scripts/game/motor_partido.js scripts/game/tactica.js scripts/game/ui.js \
  scripts/game/datos.js scripts/game/data_real.js scripts/game/plantillas27.js \
  scripts/game/plantillas_r1r2.js scripts/game/libres_reales.js \
  scripts/game/desarrollo.js scripts/game/vestuario_mundo.js \
  scripts/game/negociacion.js scripts/game/prensa.js scripts/game/rumores.js \
  scripts/game/index.html scripts/game/src/
```

Salida esperada: **nada** (ni una línea). Es el "diff 0" declarado: los 14
monolíticos, el `index.html` del juego y las 82 partes de `src/` intactos.

**1b. Equivalencia byte a byte con el entregable:** el HTML autocontenido se
genera concatenando los monolíticos (`scripts/ensamblar.py`). Verificar:

```
cd scripts && python3 ensamblar.py
sha256sum ../download/manager-futbol-espana.html
# esperado: 5c6c7a7d71b6808d4845f52e77ddbad3c89aff86e0ba88bbabc2c1af1b81d465
```

Alternativa sin regenerar: extraer el JS inline del entregable y comparar con
la concatenación de los 14 monolíticos (así se hizo en la validación original).

**1c. SHA-256 del entregable** (para cotejar con la copia que ya tengas):

```
sha256sum manager-futbol-espana-v3.2/manager-futbol-espana.html
# 5c6c7a7d71b6808d4845f52e77ddbad3c89aff86e0ba88bbabc2c1af1b81d465
```

Nota: este SHA es idéntico al del commit de partida 9540d7b (el entregable no
se regeneró en la 1A; se verificó que no hacía falta porque el juego no cambió).

## 2. Commit 04ff791 (objetivo: "comprobar el commit")

Cambios reales del commit (25 ficheros bajo `scripts/`, 0 del juego):

```
git show 04ff791 --stat
git diff --name-status 9540d7b 04ff791 -- scripts/
```

Clasificación completa en `CAMBIOS_9540d7b_04ff791.md` (grupos A–D).

## 3. Auditoría del verificador (objetivo: "auditar verificarModulos.js y sus pruebas")

**3a. Leer el código:** `fuente/tools/verificarModulos.js` (200 líneas). Puntos
de revisión sugeridos:

- `resolver()`: resolución real de especificadores (con/sin extensión,
  `directorio/` → `index.js`/`index.mjs`); bare specifiers → error conservador.
- `buscarCiclos()`: DFS con colores blanco/gris/negro y pila de evaluación:
  detecta ciclos directos (A→A) e indirectos (A→B→C→A) y los imprime completos.
- `checkSintaxis()`: copia a `.mjs` temporal + `node --check` (parser real de
  Node, sin regex ni transformaciones de por medio).
- Límite de tamaño: `fs.statSync().size` (bytes reales UTF-8 en disco) contra
  10.240 B — no caracteres, no KB decimales.
- Casos NO analizable (import dinámico, bare specifier): terminan en la lista
  `errores` → exit 1. El verificador nunca declara "sin ciclos" por no poder
  mirar algo.

**3b. Ejecutar sus pruebas** (desde `scripts/game/`):

```
node tools/test_verificarModulos.js     # 6/6 esperado
node tools/verificarModulos.js          # es/ real: verde (1 fichero)
node tools/verificarModulos.js ../src   # 82 fragmentos SIN imports: 0 ciclos
```

**3c. Falsos negativos — cómo son los fixtures** (`tools/test_verificarModulos.js`):
cada caso negativo monta ficheros temporales reales y exige que la tool salga
con exit 1 **y** que la salida contenga la marca esperada (`CICLO`,
`IMPORT ROTO`, `TAMAÑO`, `NO ANALIZABLE`, `SyntaxError`). Si la tool pasara
silenciosamente un caso negativo, el runner lo reporta como ✗ y falla.

**3d. Pruebas de adversario recomendadas** (para intentar romper la tool):

```
mkdir -p /tmp/adv && cd /tmp/adv
# import con comentario enmedio: import { x } /*c*/ from "./a.js"
printf 'import { x } /*c*/ from "./a.js";\nexport const y = x;\n' > m.js
printf 'export const x = 1;\n' > a.js
node /ruta/scripts/game/tools/verificarModulos.js /tmp/adv   # debe ser verde
# comentario que contiene "import ... from": NO debe falsear un import
printf '// import { z } from "./fantasma.js"\nexport const w = 1;\n' > m.js
node /ruta/scripts/game/tools/verificarModulos.js /tmp/adv   # debe ser verde
```

## 4. Las 8 condiciones originales (objetivo: revisión del cumplimiento)

| # | Condición | Cómo verificarla |
|---|---|---|
| 1 | Carpetas + README | `ls fuente/es/` (16 dirs) y abrir cualquier README.md |
| 2 | index_modulos experimental | `grep -c 'type="module"' fuente/index_modulos.html` → 1 |
| 3 | verificador + casos pos/neg | paso 3b (6/6) |
| 4 | manager-futbol-espana.html sin cambios | paso 1 (sha256 idéntico) |
| 5 | nada movido/borrado/reescribido | paso 1a (diff vacío en juego) + diff completo solo Añadidos/Modificados-docs |
| 6 | motor/RNG/tácticas/guardado intactos | subconjunto de 1a: motor_partido.js, engine*.js, tactica.js, ui.js |
| 7 | listado de archivos | `CAMBIOS_9540d7b_04ff791.md` |
| 8 | batería + comparación partida | paso 5 |

## 5. Batería completa y juego jugable (objetivo: "ninguna funcionalidad modificada")

**5a. Ejecutar la batería** (desde `scripts/game/`), salidas crudas ya
capturadas en `auditoria/EVIDENCIAS_BATERIA.txt`:

```
for t in test_motor.js test_subbuteo.js test_auditoria.js test_prensa.js test_rumores.js; do node $t; done
node auditoria_subbuteo.js          # NO determinista (hallazgo nº2 del informe)
node verificar_lesiones.js
node tools/comprobarTamanoArchivos.js src
node tools/verificarModulos.js
node tools/test_verificarModulos.js
```

Todas exit 0. Nota sobre las dos no deterministas: `auditoria_subbuteo.js`
(Math.random sin seed, C1/E1 con umbrales justos) y `verificar_lesiones.js`
(cifras varían por partida; lo estable es golesFantasma: 0).

**5b. Smoke de navegador** (salidas crudas en `auditoria/EVIDENCIAS_SMOKE.txt`):

- Juego real `file://`: "JG definido (juego cargado)", 0 errores de consola.
- `index_modulos.html` vía `http://` (server local; `file://` no carga módulos,
  CORS): título FASE 1A, módulo descargado (HTTP 200) y ejecutado
  (`infoAndamio().fase === "1A"`), 0 errores, y **`LIBRES_2026` undefined** →
  el entorno experimental NO carga el monolítico.
- Aislamiento en la otra dirección: el juego real tiene **0** scripts
  `type=module` y `LIBRES_2026` definido (viene del monolítico) → el juego
  real NO carga módulos ES. Aislamiento verificado en ambas direcciones.

**5c. Juego jugable**: abrir `manager-futbol-espana-v3.2/manager-futbol-espana.html`
en el navegador, crear partida y avanzar jornada (manual, 2 minutos).

## 6. Coincidencia documentación ↔ artefactos (objetivo del auditor)

| Declaración en docs | Dónde comprobarla |
|---|---|
| "16 directorios es/ con README" | `ls fuente/es/` + 16 README.md presentes |
| "UN solo script module" | `grep -c 'type="module"' fuente/index_modulos.html` = 1 |
| "46 window.X dentro de funciones" | `grep -cE '^\s*window\.[A-Za-z0-9_]+ ?=' fuente/ui.js` = 47 con indentación; 0 top-level |
| "SCHEMA_V en ui.js:12" | `grep -n "SCHEMA_V" fuente/ui.js \| head -1` |
| "PEESTANAS no existe en el proyecto" | `grep -rn "PEESTANAS" fuente/` → vacío |
| "data_real.js:242 único efecto de entorno" | `grep -n 'typeof module' fuente/data_real.js` |
| "verificador conservador" | paso 3d: caso no analizable → exit 1 |
| "1B/1C no autorizadas, no ejecutadas" | paso 2: no hay módulos ES de datos ni expuestos.js; solo andamio |

## 7. Hallazgos preexistentes (transparencia)

1. `comprobarTamanoArchivos` sobre la RAÍZ del juego: 20/112 ficheros >10 KB
   (preexistente; la tool vigilaba `src/`). Decisión pendiente del auditor.
2. `auditoria_subbuteo.js` no determinista: C1/E1 flaky (Math.random sin seed
   en fixtures). Umbrales intactos; propuesta: RNG con seed en tools (P1).

Ambos están documentados en `INFORME_FASE1A.md` §5 y fueron reportados en el
momento, no descubiertos por el auditor.

## 8. Qué NO hay en este commit (porque no estaba autorizado)

- Ningún fichero de `es/` con lógica de juego (solo andamio + READMEs).
- Ningún cambio en `manager-futbol-espana.html`, ni regenerado.
- Ninguna función movida, eliminada o reescrita (diff 1a vacío).
- FASE 1B/1C: no ejecutadas (no existe `es/datos/libresReales.js` ni
  `es/app/expuestos.js`).
